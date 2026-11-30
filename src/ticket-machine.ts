export const TICKET_STATES = [
  "queued",
  "running",
  "retry_wait",
  "awaiting_approval",
  "blocked",
  "completed",
  "failed",
  "cancelled",
] as const;

export type TicketState = (typeof TICKET_STATES)[number];

export type TicketSnapshot = {
  state: TicketState;
  attemptCount: number;
  maxAttempts: number;
};

export type TicketEvent =
  | { type: "start" }
  | { type: "complete" }
  | { type: "transient_failure"; code: string; nowMs: number; random?: () => number }
  | { type: "permanent_failure"; code: string }
  | { type: "block"; code: string }
  | { type: "retry_due"; nowMs: number; nextRetryAt: string | null }
  | { type: "request_approval" }
  | { type: "approve" }
  | { type: "resume" }
  | { type: "cancel" };

export type TicketTransition = TicketSnapshot & {
  from: TicketState;
  event: TicketEvent["type"];
  errorCode: string | null;
  nextRetryAt: string | null;
};

export class InvalidTicketTransition extends Error {
  constructor(state: TicketState, event: TicketEvent["type"]) {
    super(`invalid_ticket_transition:${state}:${event}`);
  }
}

export type AgentErrorClassification = {
  kind: "pending" | "transient" | "blocked" | "permanent";
  code: string;
};

export function classifyAgentError(reason: string): AgentErrorClassification {
  const value = reason.toLowerCase();
  if (value.includes("client_wait_timeout") || value.includes("wait aborted")) {
    return { kind: "pending", code: "CLIENT_WAIT_TIMEOUT" };
  }
  if (value.includes("429") || value.includes("rate_limit") || value.includes("rate limit")) {
    return { kind: "transient", code: "DEPENDENCY_RATE_LIMITED" };
  }
  if (
    value.includes("timeout") ||
    value.includes("network") ||
    value.includes("unavailable") ||
    /\b5\d\d\b/.test(value)
  ) {
    return { kind: "transient", code: "DEPENDENCY_UNAVAILABLE" };
  }
  if (value.includes("missing_information") || value.includes("human_input_required")) {
    return { kind: "blocked", code: "HUMAN_INPUT_REQUIRED" };
  }
  if (value.includes("turn_limit")) {
    return { kind: "blocked", code: "AGENT_TURN_LIMIT" };
  }
  if (value.includes("invalid_structured") || value.includes("invalid_arguments")) {
    return { kind: "permanent", code: "INVALID_AGENT_OUTPUT" };
  }
  if (value.includes("auth") || value.includes("401") || value.includes("403")) {
    return { kind: "permanent", code: "DEPENDENCY_AUTH_FAILED" };
  }
  return { kind: "permanent", code: "AGENT_EXECUTION_FAILED" };
}

export function computeRetryDelayMs(
  completedAttempt: number,
  random: () => number = Math.random,
  baseMs = 1_000,
  capMs = 30_000,
): number {
  const ceiling = Math.min(capMs, baseMs * 2 ** Math.max(0, completedAttempt - 1));
  return Math.floor(Math.max(0, Math.min(0.999999, random())) * ceiling);
}

export function transitionTicket(
  snapshot: TicketSnapshot,
  event: TicketEvent,
): TicketTransition {
  const result = (
    state: TicketState,
    attemptCount = snapshot.attemptCount,
    errorCode: string | null = null,
    nextRetryAt: string | null = null,
  ): TicketTransition => ({
    from: snapshot.state,
    event: event.type,
    state,
    attemptCount,
    maxAttempts: snapshot.maxAttempts,
    errorCode,
    nextRetryAt,
  });

  if (event.type === "cancel") {
    if (["completed", "failed", "cancelled"].includes(snapshot.state)) {
      throw new InvalidTicketTransition(snapshot.state, event.type);
    }
    return result("cancelled");
  }

  switch (snapshot.state) {
    case "queued":
      if (event.type === "start") return result("running", snapshot.attemptCount + 1);
      break;
    case "running":
      if (event.type === "complete") return result("completed");
      if (event.type === "permanent_failure") return result("failed", snapshot.attemptCount, event.code);
      if (event.type === "block") return result("blocked", snapshot.attemptCount, event.code);
      if (event.type === "request_approval") return result("awaiting_approval");
      if (event.type === "transient_failure") {
        if (snapshot.attemptCount >= snapshot.maxAttempts) {
          return result("blocked", snapshot.attemptCount, "RETRY_EXHAUSTED");
        }
        const delayMs = computeRetryDelayMs(snapshot.attemptCount, event.random);
        return result(
          "retry_wait",
          snapshot.attemptCount,
          event.code,
          new Date(event.nowMs + delayMs).toISOString(),
        );
      }
      break;
    case "retry_wait":
      if (event.type === "retry_due") {
        if (!event.nextRetryAt || event.nowMs < Date.parse(event.nextRetryAt)) {
          throw new InvalidTicketTransition(snapshot.state, event.type);
        }
        return result("running", snapshot.attemptCount + 1);
      }
      break;
    case "awaiting_approval":
      if (event.type === "approve") return result("running");
      break;
    case "blocked":
      if (event.type === "resume") return result("running", snapshot.attemptCount + 1);
      break;
    case "completed":
    case "failed":
    case "cancelled":
      break;
  }

  throw new InvalidTicketTransition(snapshot.state, event.type);
}
