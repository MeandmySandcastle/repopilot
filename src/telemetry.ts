import type { EntryRecord } from "@earendil-works/pi-durable";
export type TelemetryEnv = {
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
  LANGFUSE_BASE_URL?: string;
  LANGFUSE_TIMEOUT_MS?: string;
};

type ObservationType = "agent" | "span" | "generation" | "tool" | "event" | "evaluator";

const REDACTED = "[REDACTED]";

function traceId(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

function spanId(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 16);
}

export function sanitizeTelemetryValue(value: unknown, key = ""): unknown {
  if (/(secret|authorization|api[_-]?key|password|access[_-]?token|refresh[_-]?token|^token$)/i.test(key)) {
    return REDACTED;
  }
  if (typeof value === "string") return value.slice(0, 2_000);
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitizeTelemetryValue(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 100)
        .map(([childKey, childValue]) => [
          childKey,
          sanitizeTelemetryValue(childValue, childKey),
        ]),
    );
  }
  return value;
}

function toJson(value: unknown): string {
  return JSON.stringify(sanitizeTelemetryValue(value));
}

function nanoTime(iso: string): string {
  return String(BigInt(Date.parse(iso)) * 1_000_000n);
}

export class TelemetryStore {
  constructor(private readonly storage: DurableObjectStorage) {}

  migrate(): void {
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS agent_traces (
        trace_id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        operation_id TEXT NOT NULL UNIQUE,
        repository TEXT NOT NULL,
        name TEXT NOT NULL,
        model TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        input_json TEXT,
        output_json TEXT,
        export_status TEXT NOT NULL,
        export_error TEXT,
        FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id)
      )
    `);
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS agent_observations (
        span_id TEXT PRIMARY KEY,
        trace_id TEXT NOT NULL,
        parent_span_id TEXT,
        name TEXT NOT NULL,
        observation_type TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        input_json TEXT,
        output_json TEXT,
        metadata_json TEXT,
        FOREIGN KEY (trace_id) REFERENCES agent_traces(trace_id)
      )
    `);
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS agent_scores (
        score_id TEXT PRIMARY KEY,
        trace_id TEXT NOT NULL,
        name TEXT NOT NULL,
        value REAL NOT NULL,
        comment TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (trace_id) REFERENCES agent_traces(trace_id)
      )
    `);
    this.storage.sql.exec(`CREATE TABLE IF NOT EXISTS agent_score_exports (
      score_id TEXT PRIMARY KEY REFERENCES agent_scores(score_id),
      status TEXT NOT NULL, updated_at TEXT NOT NULL
    )`);
    this.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_agent_traces_ticket ON agent_traces(ticket_id)");
    this.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_agent_observations_trace ON agent_observations(trace_id, started_at)");
  }

  startAnalysis(input: {
    ticketId: string;
    sessionId: string;
    operationId: string;
    repository: string;
    model: string;
    promptCharacters: number;
    memoryIds: string[];
  }) {
    return this.storage.transactionSync(() => {
      const existing = this.getByOperation(input.operationId);
      if (existing) return existing;
      const id = traceId();
      const rootSpanId = spanId();
      const now = new Date().toISOString();
      const traceInput = {
        ticketId: input.ticketId,
        repository: input.repository,
        promptCharacters: input.promptCharacters,
        confirmedMemoryIds: input.memoryIds,
      };
      this.storage.sql.exec(
        `INSERT INTO agent_traces
          (trace_id, ticket_id, session_id, operation_id, repository, name, model,
           status, started_at, input_json, export_status)
         VALUES (?, ?, ?, ?, ?, 'ticket-analysis', ?, 'running', ?, ?, 'pending')`,
        id,
        input.ticketId,
        input.sessionId,
        input.operationId,
        input.repository,
        input.model,
        now,
        toJson(traceInput),
      );
      this.insertObservation({
        spanId: rootSpanId,
        traceId: id,
        name: "repository-agent",
        type: "agent",
        status: "running",
        startedAt: now,
        input: traceInput,
        metadata: { ticketId: input.ticketId, operationId: input.operationId },
      });
      this.insertObservation({
        spanId: spanId(),
        traceId: id,
        parentSpanId: rootSpanId,
        name: "build-context",
        type: "span",
        status: "completed",
        startedAt: now,
        endedAt: now,
        input: { repository: input.repository },
        output: { promptCharacters: input.promptCharacters, memoryIds: input.memoryIds },
      });
      this.insertObservation({
        spanId: spanId(),
        traceId: id,
        parentSpanId: rootSpanId,
        name: "model-generation",
        type: "generation",
        status: "running",
        startedAt: now,
        input: { promptCharacters: input.promptCharacters },
        metadata: { model: input.model },
      });
      return this.getTrace(id)!;
    });
  }

  // Pi persists tool results and usage in the transcript. Each retry has a new user turn.
  captureTurn(operationId: string, entries: readonly EntryRecord[]) {
    const messages = entries.flatMap(entry => entry.model ?? []);
    const boundary = messages.map(message => message.role).lastIndexOf("user");
    if (boundary < 0) return;
    this.storage.transactionSync(() => {
      const trace = this.getByOperation(operationId);
      if (!trace || trace.status !== "running") return;
      const id = String(trace.trace_id);
      const generation = this.observations(id).find(o => o.name === "model-generation");
      if (!generation || JSON.parse(String(generation.metadata_json)).captured) return;
      const start = Date.parse(String(trace.started_at));
      const turn = messages.slice(boundary + 1);
      const usage = { input: 0, output: 0, cache_read: 0, cache_write: 0, total: 0 };
      let calls = 0, cost = 0, billed = 0, priced = 0;
      for (const msg of turn) {
        if (msg.timestamp < start) continue;
        if (msg.role === "toolResult") {
          const end = Math.max(start, msg.timestamp);
          const duration = msg.durationMs ?? 0;
          this.insertObservation({
            traceId: id, spanId: spanId(), parentSpanId: String(generation.span_id),
            name: msg.toolName, type: "tool", status: msg.isError ? "error" : "completed",
            startedAt: new Date(Math.max(start, end - duration)).toISOString(),
            endedAt: new Date(end).toISOString(),
            metadata: { callId: msg.toolCallId, durationMs: msg.durationMs ?? null },
            output: { ok: !msg.isError },
          });
        }
        if (msg.role !== "assistant" || trace.model === "structured-draft-v1") continue;
        const u = msg.usage;
        calls++;
        usage.input += u.input;
        usage.output += u.output;
        usage.cache_read += u.cacheRead;
        usage.cache_write += u.cacheWrite;
        usage.total += u.totalTokens;
        if (Number.isFinite(u.cost?.total) && (u.cost.total > 0 || u.cost.totalFromProvider)) {
          cost += u.cost.total;
          priced++;
          if (u.cost.totalFromProvider) billed++;
        }
      }
      const known = calls > 0 && priced === calls;
      this.storage.sql.exec("UPDATE agent_observations SET metadata_json = ? WHERE span_id = ?",
        toJson({ model: trace.model, captured: true, modelCalls: calls,
          usage: usage.total > 0 ? usage : null, costUsd: known ? cost : null,
          costSource: !known ? "unavailable" : billed === calls ? "provider" : billed ? "mixed" : "catalog" }),
        generation.span_id);
    });
  }

  completeAnalysis(operationId: string, output: unknown, success: boolean, error?: string) {
    return this.storage.transactionSync(() => {
      const trace = this.getByOperation(operationId);
      if (!trace) return undefined;
      if (trace.status !== "running") return trace;
      const now = new Date().toISOString();
      const status = success ? "completed" : "error";
      this.storage.sql.exec(
        `UPDATE agent_traces
         SET status = ?, ended_at = ?, output_json = ?
         WHERE trace_id = ?`,
        status,
        now,
        toJson(success ? output : { error }),
        trace.trace_id,
      );
      this.storage.sql.exec(
        `UPDATE agent_observations
         SET status = ?, ended_at = ?, output_json = ?
         WHERE trace_id = ? AND status = 'running'`,
        status,
        now,
        toJson(success ? output : { error }),
        trace.trace_id,
      );
      return this.getTrace(String(trace.trace_id));
    });
  }

  addScore(traceIdValue: string, name: string, value: number, comment?: string) {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error("score_out_of_range");
    }
    this.storage.sql.exec(
      `INSERT INTO agent_scores (score_id, trace_id, name, value, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(score_id) DO NOTHING`,
      `score_${traceIdValue}_${name}`,
      traceIdValue,
      name,
      value,
      comment ?? null,
      new Date().toISOString(),
    );
  }

  getTrace(traceIdValue: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>("SELECT * FROM agent_traces WHERE trace_id = ?", traceIdValue)
      .toArray()[0];
  }

  getByOperation(operationId: string): Record<string, SqlStorageValue> | undefined {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT * FROM agent_traces WHERE operation_id = ?",
        operationId,
      )
      .toArray()[0];
  }

  getByTicket(ticketId: string) {
    const trace = this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT * FROM agent_traces WHERE ticket_id = ? ORDER BY started_at DESC LIMIT 1",
        ticketId,
      )
      .toArray()[0];
    if (!trace) return undefined;
    const id = String(trace.trace_id);
    const observations = this.observations(id);
    return {
      trace,
      observations,
      scores: this.scores(id),
      generation: JSON.parse(String(observations.find(o => o.name === "model-generation")?.metadata_json ?? "null")),
    };
  }

  observations(traceIdValue: string): Record<string, SqlStorageValue>[] {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT * FROM agent_observations WHERE trace_id = ? ORDER BY started_at, span_id",
        traceIdValue,
      )
      .toArray();
  }

  scores(traceIdValue: string): Record<string, SqlStorageValue>[] {
    return this.storage.sql
      .exec<Record<string, SqlStorageValue>>(
        "SELECT s.*, e.status AS sync_status FROM agent_scores s LEFT JOIN agent_score_exports e USING(score_id) WHERE s.trace_id = ? ORDER BY s.created_at, s.score_id",
        traceIdValue,
      )
      .toArray();
  }

  markScore(id: string, status: string) {
    this.storage.sql.exec(
      "INSERT OR REPLACE INTO agent_score_exports (score_id, status, updated_at) VALUES (?, ?, ?)",
      id, status, new Date().toISOString());
  }

  markExport(traceIdValue: string, status: string, error?: string) {
    this.storage.sql.exec(
      "UPDATE agent_traces SET export_status = ?, export_error = ? WHERE trace_id = ?",
      status,
      error?.slice(0, 500) ?? null,
      traceIdValue,
    );
    return this.getTrace(traceIdValue)!;
  }

  toOtlp(traceIdValue: string) {
    const trace = this.getTrace(traceIdValue);
    if (!trace) throw new Error("trace_not_found");
    const observations = this.observations(traceIdValue);
    const sessionId = String(trace.session_id);
    const commonAttributes = [
      attribute("langfuse.session.id", sessionId),
      attribute("langfuse.trace.name", String(trace.name)),
      attribute("langfuse.version", "repopilot-v2"),
      attribute("langfuse.trace.metadata.ticket_id", String(trace.ticket_id)),
      attribute("langfuse.trace.metadata.repository", String(trace.repository)),
    ];
    return {
      resourceSpans: [
        {
          resource: { attributes: [attribute("service.name", "durable-repo-agent")] },
          scopeSpans: [
            {
              scope: { name: "repopilot.telemetry", version: "1" },
              spans: observations.map((row) => ({
                traceId: traceIdValue,
                spanId: String(row.span_id),
                ...(row.parent_span_id ? { parentSpanId: String(row.parent_span_id) } : {}),
                name: String(row.name),
                startTimeUnixNano: nanoTime(String(row.started_at)),
                endTimeUnixNano: nanoTime(String(row.ended_at ?? row.started_at)),
                attributes: [
                  ...commonAttributes,
                  attribute("langfuse.observation.type", String(row.observation_type)),
                  ...(row.observation_type === "tool"
                    ? [attribute("langfuse.observation.metadata", String(row.metadata_json ?? "{}"))] : []),
                  attribute("langfuse.observation.input", String(row.input_json ?? "null")),
                  attribute("langfuse.observation.output", String(row.output_json ?? "null")),
                  ...(row.name === "model-generation"
                    ? [attribute("gen_ai.request.model", String(trace.model)), ...usageAttributes(row.metadata_json)]
                    : []),
                ],
                status: { code: row.status === "error" ? 2 : 1 },
              })),
            },
          ],
        },
      ],
    };
  }

  private insertObservation(input: {
    spanId: string;
    traceId: string;
    parentSpanId?: string;
    name: string;
    type: ObservationType;
    status: string;
    startedAt: string;
    endedAt?: string;
    input?: unknown;
    output?: unknown;
    metadata?: unknown;
  }): void {
    this.storage.sql.exec(
      `INSERT INTO agent_observations
        (span_id, trace_id, parent_span_id, name, observation_type, status,
         started_at, ended_at, input_json, output_json, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.spanId,
      input.traceId,
      input.parentSpanId ?? null,
      input.name,
      input.type,
      input.status,
      input.startedAt,
      input.endedAt ?? null,
      input.input === undefined ? null : toJson(input.input),
      input.output === undefined ? null : toJson(input.output),
      input.metadata === undefined ? null : toJson(input.metadata),
    );
  }
}

function usageAttributes(raw: SqlStorageValue) {
  const meta = JSON.parse(String(raw ?? "null"));
  return [
    ...(meta?.usage ? [attribute("langfuse.observation.usage_details", JSON.stringify(meta.usage))] : []),
    ...(meta?.costUsd != null ? [attribute("langfuse.observation.cost_details", JSON.stringify({ total: meta.costUsd })),
      attribute("langfuse.observation.metadata.cost_source", meta.costSource)] : []),
  ];
}

function attribute(key: string, value: string) {
  return { key, value: { stringValue: value } };
}

export class LangfuseOtlpExporter {
  constructor(
    private readonly env: TelemetryEnv,
    private readonly store: TelemetryStore,
  ) {}

  async export(traceIdValue: string): Promise<Record<string, SqlStorageValue>> {
    if (!this.env.LANGFUSE_PUBLIC_KEY || !this.env.LANGFUSE_SECRET_KEY) {
      return this.store.markExport(traceIdValue, "disabled");
    }
    const baseUrl = (this.env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com").replace(/\/$/, "");
    const timeoutValue = Number(this.env.LANGFUSE_TIMEOUT_MS ?? 1_500);
    const timeoutMs = Number.isFinite(timeoutValue)
      ? Math.max(100, Math.min(10_000, timeoutValue))
      : 1_500;
    try {
      const authorization = btoa(
        `${this.env.LANGFUSE_PUBLIC_KEY}:${this.env.LANGFUSE_SECRET_KEY}`,
      );
      const signal = AbortSignal.timeout(timeoutMs);
      const response = await fetch(`${baseUrl}/api/public/otel/v1/traces`, {
        method: "POST",
        headers: {
          authorization: `Basic ${authorization}`,
          "content-type": "application/json",
          "x-langfuse-ingestion-version": "4",
        },
        body: JSON.stringify(this.store.toOtlp(traceIdValue)),
        signal, redirect: "manual",
      });
      if (!response.ok) throw new Error(`langfuse_http_${response.status}`);
      const payload = await response.text();
      if (payload && Number(JSON.parse(payload)?.partialSuccess?.rejectedSpans) > 0)
        throw new Error("langfuse_partial_rejection");
      const scores = this.store.scores(traceIdValue).filter(row => row.sync_status !== "accepted");
      const results = await Promise.all(scores.map(async row => {
        let ok = false;
        try {
          const res = await fetch(`${baseUrl}/api/public/scores`, {
            method: "POST", signal, redirect: "manual",
            headers: { authorization: `Basic ${authorization}`, "content-type": "application/json" },
            body: JSON.stringify({ id: row.score_id, traceId: traceIdValue, name: row.name,
              value: row.value, dataType: "NUMERIC", comment: row.comment, timestamp: row.created_at }),
          });
          if (res.ok && res.status !== 207) {
            const result = await res.json() as { id?: string; message?: string };
            ok = result.id === row.score_id || (res.status === 202 && result.message === "Accepted");
          }
        } catch { /* Keep local scores available for replay. */ }
        this.store.markScore(String(row.score_id), ok ? "accepted" : "failed");
        return ok;
      }));
      return results.every(Boolean) ? this.store.markExport(traceIdValue, "exported")
        : this.store.markExport(traceIdValue, "degraded", "langfuse_score_sync_failed");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "langfuse_export_failed";
      return this.store.markExport(traceIdValue, "degraded", reason);
    }
  }
}
