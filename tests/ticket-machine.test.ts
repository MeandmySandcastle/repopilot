import { describe, expect, it } from "vitest";

import {
  classifyAgentError,
  computeRetryDelayMs,
  InvalidTicketTransition,
  transitionTicket,
  type TicketSnapshot,
} from "../src/ticket-machine";

const snapshot = (
  state: TicketSnapshot["state"],
  attemptCount = 0,
  maxAttempts = 3,
): TicketSnapshot => ({ state, attemptCount, maxAttempts });

describe("Ticket state machine", () => {
  it("starts a queued Ticket and records the first attempt", () => {
    expect(transitionTicket(snapshot("queued"), { type: "start" })).toMatchObject({
      from: "queued",
      state: "running",
      attemptCount: 1,
    });
  });

  it("rejects impossible direct completion from queued", () => {
    expect(() => transitionTicket(snapshot("queued"), { type: "complete" })).toThrow(
      InvalidTicketTransition,
    );
  });

  it("moves a transient failure into retry_wait with full-jitter backoff", () => {
    const transition = transitionTicket(snapshot("running", 1), {
      type: "transient_failure",
      code: "DEPENDENCY_UNAVAILABLE",
      nowMs: 1_000,
      random: () => 0.5,
    });

    expect(transition).toMatchObject({
      state: "retry_wait",
      attemptCount: 1,
      errorCode: "DEPENDENCY_UNAVAILABLE",
      nextRetryAt: new Date(1_500).toISOString(),
    });
  });

  it("blocks instead of retrying forever after the configured attempt limit", () => {
    expect(
      transitionTicket(snapshot("running", 3, 3), {
        type: "transient_failure",
        code: "DEPENDENCY_UNAVAILABLE",
        nowMs: 1_000,
      }),
    ).toMatchObject({ state: "blocked", errorCode: "RETRY_EXHAUSTED", attemptCount: 3 });
  });

  it("starts a due retry and increments the attempt count", () => {
    expect(
      transitionTicket(snapshot("retry_wait", 1), {
        type: "retry_due",
        nowMs: 2_000,
        nextRetryAt: new Date(1_500).toISOString(),
      }),
    ).toMatchObject({ state: "running", attemptCount: 2 });
  });

  it("refuses a retry before its due time", () => {
    expect(() =>
      transitionTicket(snapshot("retry_wait", 1), {
        type: "retry_due",
        nowMs: 1_000,
        nextRetryAt: new Date(1_500).toISOString(),
      }),
    ).toThrow(InvalidTicketTransition);
  });

  it("distinguishes permanent failure, human block, and approval", () => {
    expect(
      transitionTicket(snapshot("running", 1), {
        type: "permanent_failure",
        code: "INVALID_AGENT_OUTPUT",
      }).state,
    ).toBe("failed");
    expect(
      transitionTicket(snapshot("running", 1), {
        type: "block",
        code: "HUMAN_INPUT_REQUIRED",
      }).state,
    ).toBe("blocked");
    expect(transitionTicket(snapshot("running", 1), { type: "request_approval" }).state).toBe(
      "awaiting_approval",
    );
  });

  it("resumes blocked work and cancels nonterminal work", () => {
    expect(transitionTicket(snapshot("blocked", 1), { type: "resume" })).toMatchObject({
      state: "running",
      attemptCount: 2,
    });
    expect(transitionTicket(snapshot("retry_wait", 1), { type: "cancel" }).state).toBe(
      "cancelled",
    );
  });
});

describe("Agent error classification and retry policy", () => {
  it.each([
    ["client_wait_timeout", "pending", "CLIENT_WAIT_TIMEOUT"],
    ["provider returned 429 rate_limit", "transient", "DEPENDENCY_RATE_LIMITED"],
    ["network unavailable", "transient", "DEPENDENCY_UNAVAILABLE"],
    ["human_input_required", "blocked", "HUMAN_INPUT_REQUIRED"],
    ["turn_limit", "blocked", "AGENT_TURN_LIMIT"],
    ["invalid_structured_draft", "permanent", "INVALID_AGENT_OUTPUT"],
    ["HTTP 401 auth failure", "permanent", "DEPENDENCY_AUTH_FAILED"],
  ] as const)("classifies %s", (reason, kind, code) => {
    expect(classifyAgentError(reason)).toEqual({ kind, code });
  });

  it("uses capped exponential full jitter", () => {
    expect(computeRetryDelayMs(1, () => 0.5)).toBe(500);
    expect(computeRetryDelayMs(2, () => 0.5)).toBe(1_000);
    expect(computeRetryDelayMs(20, () => 0.5)).toBe(15_000);
  });
});
