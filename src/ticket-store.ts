import type { AdmissionDecision } from "./policy";
import {
  classifyAgentError,
  transitionTicket,
  type TicketState,
} from "./ticket-machine";

export type DeliveryInput = {
  ingressAt?: string;
  deliveryId: string;
  eventName: string;
  repository: string;
  eventAction: string;
  senderLogin: string;
  subjectNumber: number | null;
  subjectTitle: string;
  body: string;
  payloadJson: string;
  decision: AdmissionDecision;
};

export type IngestionResult = {
  deduplicated: boolean;
  deliveryId: string;
  direction: AdmissionDecision["direction"];
  reason: string;
  ticketId: string | null;
  ticketState: string | null;
};

type DeliveryRow = {
  delivery_id: string;
  direction: AdmissionDecision["direction"];
  reason: string;
  ticket_id: string | null;
};

export type TicketAnalysisBinding = {
  ticketId: string;
  state: string;
  sessionId: string | null;
  operationId: string | null;
  draftJson: string | null;
  lastError: string | null;
  errorCode: string | null;
  attemptCount: number;
  maxAttempts: number;
  nextRetryAt: string | null;
};

export class TicketStore {
  constructor(private readonly storage: DurableObjectStorage) {}

  migrate(): void {
    const sql = this.storage.sql;
    sql.exec("PRAGMA foreign_keys = ON");
    sql.exec(`
      CREATE TABLE IF NOT EXISTS webhook_deliveries (
        delivery_id TEXT PRIMARY KEY,
        event_name TEXT NOT NULL,
        repository TEXT NOT NULL,
        direction TEXT NOT NULL,
        reason TEXT NOT NULL,
        ticket_id TEXT,
        payload_json TEXT NOT NULL,
        received_at TEXT NOT NULL
      )
    `);
    sql.exec(`
      CREATE TABLE IF NOT EXISTS tickets (
        ticket_id TEXT PRIMARY KEY,
        delivery_id TEXT NOT NULL UNIQUE,
        repository TEXT NOT NULL,
        event_name TEXT NOT NULL,
        event_action TEXT NOT NULL,
        sender_login TEXT NOT NULL,
        subject_number INTEGER,
        subject_title TEXT NOT NULL,
        body TEXT NOT NULL,
        state TEXT NOT NULL,
        session_id TEXT,
        operation_id TEXT,
        draft_json TEXT,
        last_error TEXT,
        error_code TEXT,
        attempt_count INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 3,
        next_retry_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (delivery_id) REFERENCES webhook_deliveries(delivery_id)
      )
    `);
    this.ensureTicketColumn("session_id", "TEXT");
    this.ensureTicketColumn("operation_id", "TEXT");
    this.ensureTicketColumn("draft_json", "TEXT");
    this.ensureTicketColumn("last_error", "TEXT");
    this.ensureTicketColumn("error_code", "TEXT");
    this.ensureTicketColumn("attempt_count", "INTEGER NOT NULL DEFAULT 0");
    this.ensureTicketColumn("max_attempts", "INTEGER NOT NULL DEFAULT 3");
    this.ensureTicketColumn("next_retry_at", "TEXT");
    sql.exec("CREATE INDEX IF NOT EXISTS idx_tickets_state ON tickets(state)");
    sql.exec(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_operation_id ON tickets(operation_id)",
    );
    sql.exec(`
      CREATE TABLE IF NOT EXISTS ticket_events (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        from_state TEXT,
        to_state TEXT,
        data_json TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id)
      )
    `);
    sql.exec("CREATE INDEX IF NOT EXISTS idx_ticket_event_type ON ticket_events(ticket_id,event_type,event_id)");
  }

  ingest(input: DeliveryInput): IngestionResult {
    return this.storage.transactionSync(() => {
      const existing = this.storage.sql
        .exec<Record<string, SqlStorageValue>>(
          `SELECT delivery_id, direction, reason, ticket_id
           FROM webhook_deliveries WHERE delivery_id = ?`,
          input.deliveryId,
        )
        .toArray()[0] as DeliveryRow | undefined;

      if (existing) {
        return {
          deduplicated: true,
          deliveryId: existing.delivery_id,
          direction: existing.direction,
          reason: existing.reason,
          ticketId: existing.ticket_id,
          ticketState: existing.ticket_id ? this.getTicketState(existing.ticket_id) : null,
        };
      }

      const now = new Date().toISOString();
      const ticketId = input.decision.direction === "accept" ? `t_${crypto.randomUUID()}` : null;

      this.storage.sql.exec(
        `INSERT INTO webhook_deliveries
          (delivery_id, event_name, repository, direction, reason, ticket_id, payload_json, received_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
        input.deliveryId,
        input.eventName,
        input.repository,
        input.decision.direction,
        input.decision.reason,
        input.payloadJson,
        input.ingressAt ?? now,
      );

      if (ticketId) {
        this.storage.sql.exec(
          `INSERT INTO tickets
            (ticket_id, delivery_id, repository, event_name, event_action, sender_login,
             subject_number, subject_title, body, state, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
          ticketId,
          input.deliveryId,
          input.repository,
          input.eventName,
          input.eventAction,
          input.senderLogin,
          input.subjectNumber,
          input.subjectTitle,
          input.body,
          now,
          now,
        );
        this.appendEvent(ticketId, "ticket_created", null, "queued", {
          ingressAt: input.ingressAt ?? null,
          deliveryId: input.deliveryId,
        });
        this.storage.sql.exec(
          "UPDATE webhook_deliveries SET ticket_id = ? WHERE delivery_id = ?",
          ticketId,
          input.deliveryId,
        );
      }

      return {
        deduplicated: false,
        deliveryId: input.deliveryId,
        direction: input.decision.direction,
        reason: input.decision.reason,
        ticketId,
        ticketState: ticketId ? "queued" : null,
      };
    });
  }

  getTicket(ticketId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        `SELECT ticket_id, delivery_id, repository, event_name, event_action, sender_login,
                subject_number, subject_title, body, state, session_id, operation_id,
                draft_json, last_error, error_code, attempt_count, max_attempts,
                next_retry_at, created_at, updated_at
         FROM tickets WHERE ticket_id = ?`,
        ticketId,
      )
      .toArray()[0];
  }

  listTickets(): Record<string, SqlStorageValue>[] {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        `SELECT ticket_id, delivery_id, repository, event_name, event_action, sender_login,
                subject_number, subject_title, state, session_id, operation_id,
                draft_json, last_error, error_code, attempt_count, max_attempts,
                next_retry_at, created_at, updated_at
         FROM tickets ORDER BY created_at DESC LIMIT 100`,
      )
      .toArray();
  }

  getDelivery(deliveryId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        `SELECT delivery_id, event_name, repository, direction, reason, ticket_id, received_at
         FROM webhook_deliveries WHERE delivery_id = ?`,
        deliveryId,
      )
      .toArray()[0];
  }

  bindAnalysis(ticketId: string, sessionId: string, operationId: string): TicketAnalysisBinding {
    return this.storage.transactionSync(() => {
      const current = this.getAnalysisBinding(ticketId);
      if (!current) {
        throw new Error("ticket_not_found");
      }
      if (current.sessionId && current.sessionId !== sessionId) {
        return current;
      }
      if (current.operationId && current.operationId !== operationId) {
        return current;
      }

      const transition =
        current.state === "queued"
          ? transitionTicket(this.snapshot(current), { type: "start" })
          : null;
      const nextState = transition?.state ?? current.state;
      const attemptCount = transition?.attemptCount ?? current.attemptCount;
      const now = new Date().toISOString();
      this.storage.sql.exec(
        `UPDATE tickets
         SET state = ?, session_id = ?, operation_id = ?, last_error = NULL,
             error_code = NULL, attempt_count = ?, next_retry_at = NULL, updated_at = ?
         WHERE ticket_id = ?`,
        nextState,
        sessionId,
        operationId,
        attemptCount,
        now,
        ticketId,
      );
      if (nextState !== current.state) {
        this.appendEvent(ticketId, "analysis_submitted", current.state, nextState, {
          sessionId,
          operationId,
        });
      }
      return this.getAnalysisBinding(ticketId)!;
    });
  }

  completeAnalysis(ticketId: string, draftJson: string): TicketAnalysisBinding {
    return this.storage.transactionSync(() => {
      const current = this.getAnalysisBinding(ticketId);
      if (!current) {
        throw new Error("ticket_not_found");
      }
      if (current.state === "completed") return current;
      const transition = transitionTicket(this.snapshot(current), { type: "complete" });
      const now = new Date().toISOString();
      this.storage.sql.exec(
        `UPDATE tickets
         SET state = ?, draft_json = ?, last_error = NULL, error_code = NULL,
             next_retry_at = NULL, updated_at = ?
         WHERE ticket_id = ?`,
        transition.state,
        draftJson,
        now,
        ticketId,
      );
      this.appendEvent(ticketId, "analysis_completed", current.state, transition.state, null);
      return this.getAnalysisBinding(ticketId)!;
    });
  }

  failAnalysis(ticketId: string, reason: string): TicketAnalysisBinding {
    return this.storage.transactionSync(() => {
      const current = this.getAnalysisBinding(ticketId);
      if (!current) {
        throw new Error("ticket_not_found");
      }
      const classification = classifyAgentError(reason);
      if (classification.kind === "pending") return current;
      const transition = transitionTicket(
        this.snapshot(current),
        classification.kind === "transient"
          ? {
              type: "transient_failure",
              code: classification.code,
              nowMs: Date.now(),
            }
          : classification.kind === "blocked"
            ? { type: "block", code: classification.code }
            : { type: "permanent_failure", code: classification.code },
      );
      const now = new Date().toISOString();
      this.storage.sql.exec(
        `UPDATE tickets
         SET state = ?, last_error = ?, error_code = ?, next_retry_at = ?, updated_at = ?
         WHERE ticket_id = ?`,
        transition.state,
        reason,
        transition.errorCode,
        transition.nextRetryAt,
        now,
        ticketId,
      );
      this.appendEvent(ticketId, `analysis_${transition.state}`, current.state, transition.state, {
        reason,
        errorCode: transition.errorCode,
        nextRetryAt: transition.nextRetryAt,
      });
      return this.getAnalysisBinding(ticketId)!;
    });
  }

  retryAnalysis(ticketId: string, nowMs = Date.now()): TicketAnalysisBinding {
    return this.storage.transactionSync(() => {
      const current = this.getAnalysisBinding(ticketId);
      if (!current) throw new Error("ticket_not_found");
      const transition = transitionTicket(this.snapshot(current), {
        type: "retry_due",
        nowMs,
        nextRetryAt: current.nextRetryAt,
      });
      const now = new Date(nowMs).toISOString();
      this.storage.sql.exec(
        `UPDATE tickets
         SET state = ?, operation_id = NULL, last_error = NULL, error_code = NULL,
             attempt_count = ?, next_retry_at = NULL, updated_at = ?
         WHERE ticket_id = ?`,
        transition.state,
        transition.attemptCount,
        now,
        ticketId,
      );
      this.appendEvent(ticketId, "analysis_retry_started", current.state, transition.state, {
        attemptCount: transition.attemptCount,
      });
      return this.getAnalysisBinding(ticketId)!;
    });
  }

  getAnalysisBinding(ticketId: string): TicketAnalysisBinding | undefined {
    const row = this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        `SELECT ticket_id, state, session_id, operation_id, draft_json, last_error,
                error_code, attempt_count, max_attempts, next_retry_at
         FROM tickets WHERE ticket_id = ?`,
        ticketId,
      )
      .toArray()[0];
    if (!row) return undefined;
    return {
      ticketId: String(row.ticket_id),
      state: String(row.state),
      sessionId: typeof row.session_id === "string" ? row.session_id : null,
      operationId: typeof row.operation_id === "string" ? row.operation_id : null,
      draftJson: typeof row.draft_json === "string" ? row.draft_json : null,
      lastError: typeof row.last_error === "string" ? row.last_error : null,
      errorCode: typeof row.error_code === "string" ? row.error_code : null,
      attemptCount: typeof row.attempt_count === "number" ? row.attempt_count : 0,
      maxAttempts: typeof row.max_attempts === "number" ? row.max_attempts : 3,
      nextRetryAt: typeof row.next_retry_at === "string" ? row.next_retry_at : null,
    };
  }

  listEvents(ticketId: string): Record<string, SqlStorageValue>[] {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        `SELECT event_id, event_type, from_state, to_state, data_json, created_at
         FROM ticket_events WHERE ticket_id = ? ORDER BY event_id`,
        ticketId,
      )
      .toArray();
  }

  private getTicketState(ticketId: string): string | null {
    const row = this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT state FROM tickets WHERE ticket_id = ?",
        ticketId,
      )
      .toArray()[0];
    return typeof row?.state === "string" ? row.state : null;
  }

  private ensureTicketColumn(name: string, definition: string): void {
    const columns = this.storage.sql
      .exec<Record<string, SqlStorageValue>>("PRAGMA table_info(tickets)")
      .toArray();
    if (!columns.some((column) => column.name === name)) {
      this.storage.sql.exec(`ALTER TABLE tickets ADD COLUMN ${name} ${definition}`);
    }
  }

  private appendEvent(
    ticketId: string,
    eventType: string,
    fromState: string | null,
    toState: string | null,
    data: unknown,
  ): void {
    this.storage.sql.exec(
      `INSERT INTO ticket_events
        (ticket_id, event_type, from_state, to_state, data_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ticketId,
      eventType,
      fromState,
      toState,
      data === null ? null : JSON.stringify(data),
      new Date().toISOString(),
    );
  }

  private snapshot(binding: TicketAnalysisBinding) {
    return {
      state: binding.state as TicketState,
      attemptCount: binding.attemptCount,
      maxAttempts: binding.maxAttempts,
    };
  }
}

