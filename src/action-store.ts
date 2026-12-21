export type CommentAction = {
  type: "github.comment";
  repository: string;
  issueNumber: number;
  body: string;
};

export type DraftPrAction = {
  type: "github.draft_pr";
  repository: string;
  base: string;
  branch: string;
  path: string;
  content: string;
  commitMessage: string;
  title: string;
  body: string;
};

export type RepositoryAction = CommentAction | DraftPrAction;

export type ApprovalDecision = "approve" | "deny" | "takeover";

export const OUTBOX_MAX_ATTEMPTS = 3;
export const OUTBOX_LEASE_MS = 30_000;

export function computeOutboxRetryDelayMs(attemptCount: number): number {
  return Math.min(30_000, 250 * 2 ** Math.max(0, attemptCount - 1));
}

export class ActionConflictError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
    .join(",")}}`;
}

export async function actionHash(action: RepositoryAction): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalize(action));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((value) => value.toString(16).padStart(2, "0")).join("");
}

export class ActionStore {
  constructor(private readonly storage: DurableObjectStorage) {}

  migrate(): void {
    const sql = this.storage.sql;
    sql.exec(`
      CREATE TABLE IF NOT EXISTS approvals (
        approval_id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL,
        action_type TEXT NOT NULL,
        action_payload_json TEXT NOT NULL,
        action_hash TEXT NOT NULL,
        status TEXT NOT NULL,
        requested_at TEXT NOT NULL,
        decided_at TEXT,
        decided_by TEXT,
        FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id),
        UNIQUE(ticket_id, action_hash)
      )
    `);
    sql.exec(`
      CREATE TABLE IF NOT EXISTS outbox (
        outbox_id TEXT PRIMARY KEY,
        approval_id TEXT NOT NULL UNIQUE,
        effect_key TEXT NOT NULL UNIQUE,
        action_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL,
        attempt_count INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 3,
        next_attempt_at TEXT,
        lease_owner TEXT,
        lease_token TEXT,
        lease_until TEXT,
        remote_result_json TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (approval_id) REFERENCES approvals(approval_id)
      )
    `);
    sql.exec("CREATE TABLE IF NOT EXISTS review_events (approval_id TEXT PRIMARY KEY REFERENCES approvals(approval_id), outcome TEXT NOT NULL, actor TEXT NOT NULL, reason TEXT, at TEXT NOT NULL, replacement_id TEXT UNIQUE REFERENCES approvals(approval_id))");
    sql.exec("CREATE TABLE IF NOT EXISTS delivery_attempts (outbox_id TEXT NOT NULL REFERENCES outbox(outbox_id), attempt INTEGER NOT NULL, claimed_at TEXT NOT NULL, finished_at TEXT, result TEXT NOT NULL, mode TEXT NOT NULL, PRIMARY KEY(outbox_id,attempt))");
    this.ensureOutboxColumn("max_attempts", "INTEGER NOT NULL DEFAULT 3");
    this.ensureOutboxColumn("next_attempt_at", "TEXT");
    this.ensureOutboxColumn("lease_owner", "TEXT");
    this.ensureOutboxColumn("lease_token", "TEXT");
    this.ensureOutboxColumn("lease_until", "TEXT");
    // Legacy direct deliveries have no lease or trustworthy completion status.
    sql.exec(`UPDATE outbox SET status = 'dead_letter', last_error = 'legacy_delivery_check_remote',
      lease_owner = NULL, lease_token = NULL, lease_until = NULL, next_attempt_at = NULL
      WHERE status = 'delivering'`);
    sql.exec(`
      CREATE TABLE IF NOT EXISTS simulated_github_comments (
        effect_key TEXT PRIMARY KEY,
        remote_comment_id TEXT NOT NULL,
        repository TEXT NOT NULL,
        issue_number INTEGER NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    sql.exec("CREATE INDEX IF NOT EXISTS idx_pending_attempts ON delivery_attempts(result,outbox_id)");
    sql.exec("CREATE INDEX IF NOT EXISTS idx_approvals_ticket ON approvals(ticket_id)");
    sql.exec("CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status)");
    sql.exec(
      "CREATE INDEX IF NOT EXISTS idx_outbox_dispatch ON outbox(status, next_attempt_at, lease_until, created_at)",
    );
  }

  createCommentApproval(ticketId: string, action: CommentAction, hash: string) {
    return this.createApproval(ticketId, action, hash);
  }

  createDraftPrApproval(ticketId: string, action: DraftPrAction, hash: string) {
    return this.createApproval(ticketId, action, hash);
  }

  private createApproval(ticketId: string, action: RepositoryAction, hash: string) {
    return this.storage.transactionSync(() => {
      const existing = this.storage.sql
        .exec<Record<string, SqlStorageValue>>(
          "SELECT * FROM approvals WHERE ticket_id = ? AND action_hash = ?",
          ticketId,
          hash,
        )
        .toArray()[0];
      if (existing) return { deduplicated: true, approval: existing };

      const ticket = this.storage.sql
        .exec<Record<string, SqlStorageValue>>("SELECT ticket_id FROM tickets WHERE ticket_id = ?", ticketId)
        .toArray()[0];
      if (!ticket) throw new ActionConflictError("ticket_not_found", "Ticket does not exist.");

      const approvalId = `apr_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      this.storage.sql.exec(
        `INSERT INTO approvals
          (approval_id, ticket_id, action_type, action_payload_json, action_hash, status, requested_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
        approvalId,
        ticketId,
        action.type,
        JSON.stringify(action),
        hash,
        now,
      );
      return { deduplicated: false, approval: this.getApproval(approvalId)! };
    });
  }

  async reviseBody(id: string, actor: string, expectedHash: string, body: string, reason: string) {
    const old = this.getApproval(id);
    if (!old) throw new ActionConflictError("approval_not_found", "Unknown proposal.");
    const previous = JSON.parse(String(old.action_payload_json)) as RepositoryAction;
    if (!body.trim() || body.length > 10000 || !reason.trim() || !actor.trim() ||
        previous.body.trim() === body.trim() || await actionHash(previous) !== expectedHash) {
      throw new ActionConflictError("invalid_revision", "Check the original action, text and reason.");
    }
    const action = { ...previous, body: body.trim() };
    const hash = await actionHash(action);
    return this.storage.transactionSync(() => {
      const row = this.getApproval(id)!;
      if (row.action_hash !== expectedHash || row.action_payload_json !== old.action_payload_json)
        throw new ActionConflictError("approval_mismatch", "Stale revision.");
      const prior = this.storage.sql.exec("SELECT replacement_id,actor,reason FROM review_events WHERE approval_id=?",id).toArray()[0];
      if (prior?.replacement_id && prior.actor === actor && prior.reason === reason) {
        const approval = this.getApproval(String(prior.replacement_id))!;
        if (approval.action_hash === hash)
          return { approval, action, actionHash: hash, deduplicated: true };
      }
      if (row.status !== "pending" || this.storage.sql.exec(
        "SELECT 1 FROM approvals WHERE ticket_id=? AND action_hash=?", row.ticket_id, hash).toArray().length)
        throw new ActionConflictError("revision_conflict", "Review a fresh proposal.");
      const next = "apr_" + crypto.randomUUID(), now = new Date().toISOString();
      const sql = this.storage.sql;
      sql.exec("UPDATE approvals SET status='superseded',decided_at=?,decided_by=? WHERE approval_id=? AND status='pending'",now,actor,id);
      sql.exec("INSERT INTO approvals(approval_id,ticket_id,action_type,action_payload_json,action_hash,status,requested_at) VALUES(?,?,?,?,?,'pending',?)",
        next,row.ticket_id,row.action_type,JSON.stringify(action),hash,now);
      sql.exec("INSERT INTO review_events VALUES(?,?,?,?,?,?)",id,"revised",actor,reason,now,next);
      return { approval: this.getApproval(next)!, action, actionHash: hash, deduplicated: false };
    });
  }

  decideApproval(
    approvalId: string,
    decision: ApprovalDecision,
    actor: string,
    suppliedHash: string,
    reason: string | null = null,
  ) {
    return this.storage.transactionSync(() => {
      const approval = this.getApproval(approvalId);
      if (!approval) throw new ActionConflictError("approval_not_found", "Approval does not exist.");
      if (approval.action_hash !== suppliedHash) {
        throw new ActionConflictError(
          "approval_mismatch",
          "The approved hash does not match the current action payload.",
        );
      }

      if (!["approve","deny","takeover"].includes(decision) || !actor.trim() ||
          (decision === "takeover" && !reason?.trim()))
        throw new ActionConflictError("invalid_feedback", "Takeover needs an explicit reason.");
      const status = decision === "approve" ? "approved" : decision === "deny" ? "denied" : "taken_over";
      if (approval.status !== "pending") {
        if (approval.status !== status)
          throw new ActionConflictError("review_conflict", "A different decision is already recorded.");
        return {
          deduplicated: true,
          approval,
          outbox: this.getOutboxByApproval(approvalId) ?? null,
        };
      }

      const now = new Date().toISOString();
      const revised = this.storage.sql.exec("SELECT 1 FROM review_events WHERE replacement_id=?",approvalId).toArray().length;
      const outcome = decision === "approve" ? (revised ? "approved_edited" : "approved_direct")
        : decision === "deny" ? "rejected" : "taken_over";
      this.storage.sql.exec("INSERT INTO review_events VALUES(?,?,?,?,?,NULL)",approvalId,outcome,actor,reason,now);
      this.storage.sql.exec(
        `UPDATE approvals SET status = ?, decided_at = ?, decided_by = ? WHERE approval_id = ? AND status = 'pending'`,
        status,
        now,
        actor,
        approvalId,
      );

      if (this.getApproval(approvalId)?.status !== status)
        throw new ActionConflictError("review_conflict", "Concurrent approval update.");
      let outbox: Record<string, SqlStorageValue> | null = null;
      if (decision === "approve") {
        const outboxId = `out_${crypto.randomUUID()}`;
        const actionType = String(approval.action_type);
        const effectKey = `${actionType}:${approvalId}:${suppliedHash}`;
        this.storage.sql.exec(
          `INSERT INTO outbox
            (outbox_id, approval_id, effect_key, action_type, payload_json, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
          outboxId,
          approvalId,
          effectKey,
          actionType,
          approval.action_payload_json,
          now,
          now,
        );
        outbox = this.getOutbox(outboxId)!;
      }
      return { deduplicated: false, approval: this.getApproval(approvalId)!, outbox };
    });
  }

  getApproval(approvalId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>("SELECT * FROM approvals WHERE approval_id = ?", approvalId)
      .toArray()[0];
  }

  getOutbox(outboxId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>("SELECT * FROM outbox WHERE outbox_id = ?", outboxId)
      .toArray()[0];
  }

  getOutboxByApproval(approvalId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>("SELECT * FROM outbox WHERE approval_id = ?", approvalId)
      .toArray()[0];
  }

  claimNext(workerId: string, nowMs = Date.now(), leaseMs = OUTBOX_LEASE_MS, requestedId?: string, mode = "unspecified") {
    return this.storage.transactionSync(() => {
      const now = new Date(nowMs).toISOString();
      // A worker can disappear after consuming its final attempt. Sweep on demand,
      // even when no other entry is eligible. Never infer remote failure from expiry.
      this.storage.sql.exec(
        `UPDATE outbox SET status = 'dead_letter', last_error = 'attempts_exhausted_check_remote',
            next_attempt_at = NULL, lease_owner = NULL, lease_token = NULL, lease_until = NULL,
            updated_at = ?
         WHERE attempt_count >= max_attempts AND
           (status IN ('pending', 'uncertain') OR (status = 'leased' AND lease_until <= ?))`,
        now, now,
      );
      this.storage.sql.exec("UPDATE delivery_attempts SET result='lease_expired' WHERE result='claimed' AND outbox_id IN (SELECT outbox_id FROM outbox WHERE status='dead_letter' AND last_error='attempts_exhausted_check_remote')");
      const candidate = this.storage.sql
        .exec<Record<string, SqlStorageValue>>(
          `SELECT * FROM outbox
           WHERE (? IS NULL OR outbox_id = ?) AND attempt_count < max_attempts
             AND (
               (status IN ('pending', 'uncertain') AND (next_attempt_at IS NULL OR next_attempt_at <= ?))
               OR (status = 'leased' AND lease_until <= ?)
             )
           ORDER BY created_at, outbox_id
           LIMIT 1`,
          requestedId ?? null,
          requestedId ?? null,
          now,
          now,
        )
        .toArray()[0];
      if (!candidate) return null;

      const leaseToken = crypto.randomUUID();
      const leaseUntil = new Date(nowMs + Math.max(100, leaseMs)).toISOString();
      this.storage.sql.exec(
        `UPDATE outbox
         SET status = 'leased',
             lease_owner = ?,
             lease_token = ?,
             lease_until = ?,
             attempt_count = attempt_count + 1,
             updated_at = ?
         WHERE outbox_id = ?`,
        workerId,
        leaseToken,
        leaseUntil,
        now,
        candidate.outbox_id,
      );
      this.storage.sql.exec("UPDATE delivery_attempts SET result='lease_expired' WHERE outbox_id=? AND result='claimed'",candidate.outbox_id);
      this.storage.sql.exec("INSERT INTO delivery_attempts VALUES(?,?,?,NULL,'claimed',?)",
        candidate.outbox_id,Number(candidate.attempt_count)+1,now,mode);
      return this.getOutbox(String(candidate.outbox_id))!;
    });
  }

  markDispatchFailure(
    outboxId: string,
    leaseToken: string,
    reason: string,
    nowMs = Date.now(),
    permanent = false,
    uncertain = false,
  ) {
    return this.storage.transactionSync(() => {
      const current = this.requireLease(outboxId, leaseToken);
      const attemptCount = Number(current.attempt_count);
      const maxAttempts = Number(current.max_attempts);
      const deadLetter = permanent || attemptCount >= maxAttempts;
      const now = new Date(nowMs).toISOString();
      const nextAttemptAt = deadLetter
        ? null
        : new Date(nowMs + computeOutboxRetryDelayMs(attemptCount)).toISOString();
      this.storage.sql.exec(
        `UPDATE outbox
         SET status = ?, next_attempt_at = ?, lease_owner = NULL, lease_token = NULL,
             lease_until = NULL, last_error = ?, updated_at = ?
         WHERE outbox_id = ?`,
        deadLetter ? "dead_letter" : uncertain ? "uncertain" : "pending",
        nextAttemptAt,
        reason,
        now,
        outboxId,
      );
      this.storage.sql.exec("UPDATE delivery_attempts SET result=?,finished_at=? WHERE outbox_id=? AND attempt=?",
        deadLetter ? "dead_letter" : uncertain ? "uncertain" : "retryable",now,outboxId,attemptCount);
      return this.getOutbox(outboxId)!;
    });
  }

  markDispatchDelivered(outboxId: string, leaseToken: string, remoteResult: unknown, nowMs = Date.now()) {
    return this.storage.transactionSync(() => {
      const current = this.requireLease(outboxId, leaseToken);
      const now = new Date(nowMs).toISOString();
      this.storage.sql.exec("UPDATE delivery_attempts SET result='delivered',finished_at=? WHERE outbox_id=? AND attempt=?",
        now,outboxId,current.attempt_count);
      this.storage.sql.exec(
        `UPDATE outbox
         SET status = 'delivered', remote_result_json = ?, last_error = NULL,
             next_attempt_at = NULL, lease_owner = NULL, lease_token = NULL,
             lease_until = NULL, updated_at = ?
         WHERE outbox_id = ?`,
        JSON.stringify(remoteResult),
        now,
        outboxId,
      );
      return this.getOutbox(outboxId)!;
    });
  }

  assertPublishable(
    snapshot: Record<string, SqlStorageValue>,
    hash: string,
    type: RepositoryAction["type"],
    nowMs: number,
  ): void {
    const row = this.requireLease(String(snapshot.outbox_id), String(snapshot.lease_token));
    if (!row.lease_until || String(row.lease_until) <= new Date(nowMs).toISOString()) {
      throw new ActionConflictError("lease_lost", "Lease expired before the remote mutation.");
    }
    const approval = this.getApproval(String(row.approval_id));
    if (
      approval?.status !== "approved" ||
      approval.action_type !== type || approval.action_hash !== hash ||
      approval.action_payload_json !== snapshot.payload_json ||
      row.payload_json !== snapshot.payload_json || row.action_type !== type ||
      row.approval_id !== snapshot.approval_id || row.effect_key !== snapshot.effect_key ||
      row.effect_key !== [type, row.approval_id, hash].join(":")
    ) {
      throw new ActionConflictError("approval_mismatch", "Action differs from approved payload.");
    }
  }

  publishFixtureComment(effectKey: string, action: CommentAction) {
    return this.storage.transactionSync(() => {
      const existing = this.storage.sql
        .exec<Record<string, SqlStorageValue>>(
          "SELECT * FROM simulated_github_comments WHERE effect_key = ?",
          effectKey,
        )
        .toArray()[0];
      if (existing) return { deduplicated: true, remote: existing };
      const remoteCommentId = `fixture_comment_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      this.storage.sql.exec(
        `INSERT INTO simulated_github_comments
          (effect_key, remote_comment_id, repository, issue_number, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        effectKey,
        remoteCommentId,
        action.repository,
        action.issueNumber,
        action.body,
        now,
      );
      return {
        deduplicated: false,
        remote: this.storage.sql
          .exec<Record<string, SqlStorageValue>>(
            "SELECT * FROM simulated_github_comments WHERE effect_key = ?",
            effectKey,
          )
          .toArray()[0],
      };
    });
  }

  countFixtureComments(effectKey: string): number {
    const row = this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT COUNT(*) AS count FROM simulated_github_comments WHERE effect_key = ?",
        effectKey,
      )
      .toArray()[0];
    return typeof row?.count === "number" ? row.count : 0;
  }

  listOutbox(): Record<string, SqlStorageValue>[] {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>("SELECT * FROM outbox ORDER BY created_at, outbox_id")
      .toArray();
  }

  private requireLease(outboxId: string, leaseToken: string): Record<string, SqlStorageValue> {
    const current = this.getOutbox(outboxId);
    if (!current) throw new ActionConflictError("outbox_not_found", "Outbox item does not exist.");
    if (current.status !== "leased" || current.lease_token !== leaseToken) {
      throw new ActionConflictError(
        "lease_lost",
        "The worker no longer owns this Outbox lease; its result must be discarded.",
      );
    }
    return current;
  }

  private ensureOutboxColumn(name: string, definition: string): void {
    const columns = this.storage.sql
      .exec<Record<string, SqlStorageValue>>("PRAGMA table_info(outbox)")
      .toArray();
    if (!columns.some((column) => column.name === name)) {
      this.storage.sql.exec(`ALTER TABLE outbox ADD COLUMN ${name} ${definition}`);
    }
  }
}
