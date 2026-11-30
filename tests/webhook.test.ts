import { describe, expect, it } from "vitest";

import {
  extractWebhookFacts,
  parseAllowedSenders,
  verifyGitHubWebhookSignature,
} from "../src/webhook";

describe("verifyGitHubWebhookSignature", () => {
  it("matches GitHub's published HMAC-SHA256 test vector", async () => {
    await expect(
      verifyGitHubWebhookSignature(
        "It's a Secret to Everybody",
        "Hello, World!",
        "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17",
      ),
    ).resolves.toBe(true);
  });

  it("rejects a changed body", async () => {
    await expect(
      verifyGitHubWebhookSignature(
        "It's a Secret to Everybody",
        "Hello, World?",
        "sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17",
      ),
    ).resolves.toBe(false);
  });

  it("rejects missing and malformed signatures", async () => {
    await expect(verifyGitHubWebhookSignature("secret", "body", null)).resolves.toBe(false);
    await expect(verifyGitHubWebhookSignature("secret", "body", "sha256=xyz")).resolves.toBe(
      false,
    );
  });
});

describe("extractWebhookFacts", () => {
  const payload = {
    action: "opened",
    repository: { full_name: "yhl0211/diffusion" },
    sender: { login: "yhl0211" },
    issue: {
      number: 7,
      title: "CI fails on Windows",
      body: "@repopilot please investigate",
    },
  };

  it("accepts an allowed sender who explicitly mentions the agent", () => {
    const facts = extractWebhookFacts(
      payload,
      "yhl0211/diffusion",
      "issues",
      parseAllowedSenders("YHL0211"),
      "repopilot",
    );
    expect(facts.decision).toEqual({
      direction: "accept",
      reason: "authorized_human_request",
    });
    expect(facts.subjectNumber).toBe(7);
  });

  it("rejects a payload whose repository differs from the routed repository", () => {
    const facts = extractWebhookFacts(
      payload,
      "attacker/other",
      "issues",
      parseAllowedSenders("yhl0211"),
      "repopilot",
    );
    expect(facts.decision.reason).toBe("repository_not_allowed");
  });

  it("ignores a trusted event that neither mentions the agent nor matches a rule", () => {
    const facts = extractWebhookFacts(
      { ...payload, issue: { ...payload.issue, body: "ordinary issue text" } },
      "yhl0211/diffusion",
      "issues",
      parseAllowedSenders("yhl0211"),
      "repopilot",
    );
    expect(facts.decision.direction).toBe("ignore");
  });
});

