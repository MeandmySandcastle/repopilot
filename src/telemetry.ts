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
       VALUES (?, ?, ?, ?, ?, ?)`,
      `score_${crypto.randomUUID()}`,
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
    return {
      trace,
      observations: this.observations(id),
      scores: this.scores(id),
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
        "SELECT * FROM agent_scores WHERE trace_id = ? ORDER BY created_at, score_id",
        traceIdValue,
      )
      .toArray();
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
      attribute("langfuse.version", "day29-v1"),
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
                  attribute("langfuse.observation.input", String(row.input_json ?? "null")),
                  attribute("langfuse.observation.output", String(row.output_json ?? "null")),
                  ...(row.name === "model-generation"
                    ? [attribute("gen_ai.request.model", String(trace.model))]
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
      const response = await fetch(`${baseUrl}/api/public/otel/v1/traces`, {
        method: "POST",
        headers: {
          authorization: `Basic ${authorization}`,
          "content-type": "application/json",
          "x-langfuse-ingestion-version": "4",
        },
        body: JSON.stringify(this.store.toOtlp(traceIdValue)),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`langfuse_http_${response.status}`);
      return this.store.markExport(traceIdValue, "exported");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "langfuse_export_failed";
      return this.store.markExport(traceIdValue, "degraded", reason);
    }
  }
}
