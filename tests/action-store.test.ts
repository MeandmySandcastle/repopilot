import { describe, expect, it } from "vitest";

import {
  actionHash,
  computeOutboxRetryDelayMs,
  type CommentAction,
} from "../src/action-store";

describe("approval action hash", () => {
  const action: CommentAction = {
    type: "github.comment",
    repository: "yhl0211/diffusion",
    issueNumber: 25,
    body: "Evidence-backed reply",
  };

  it("is stable for the same logical action", async () => {
    expect(await actionHash(action)).toBe(await actionHash({ ...action }));
  });

  it("changes when approved content changes", async () => {
    expect(await actionHash(action)).not.toBe(
      await actionHash({ ...action, body: "Changed after approval" }),
    );
  });
});

describe("Outbox retry schedule", () => {
  it("uses capped exponential backoff", () => {
    expect(computeOutboxRetryDelayMs(1)).toBe(250);
    expect(computeOutboxRetryDelayMs(2)).toBe(500);
    expect(computeOutboxRetryDelayMs(3)).toBe(1_000);
    expect(computeOutboxRetryDelayMs(20)).toBe(30_000);
  });
});
