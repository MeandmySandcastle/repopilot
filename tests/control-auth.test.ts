import { describe, expect, it } from "vitest";

import { authorizeControlRequest, autoAnalyzeWebhooksEnabled } from "../src/control-auth";

describe("authorizeControlRequest", () => {
  it("fails closed when the control token is not configured", async () => {
    await expect(authorizeControlRequest(new Request("https://example.test/v1"), undefined)).resolves.toEqual({
      authorized: false,
      error: "control_token_not_configured",
      status: 503,
    });
  });

  it("accepts only the configured bearer token", async () => {
    const accepted = new Request("https://example.test/v1", {
      headers: { authorization: "Bearer staging-secret" },
    });
    const rejected = new Request("https://example.test/v1", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    await expect(authorizeControlRequest(accepted, "staging-secret")).resolves.toEqual({ authorized: true });
    await expect(authorizeControlRequest(rejected, "staging-secret")).resolves.toMatchObject({
      authorized: false,
      status: 401,
    });
  });
});

describe("autoAnalyzeWebhooksEnabled", () => {
  it.each(["1", "true", "TRUE", "yes", "on"])("enables auto analysis for %s", (value) => {
    expect(autoAnalyzeWebhooksEnabled(value)).toBe(true);
  });

  it.each([undefined, "", "0", "false", "off"])("keeps auto analysis disabled for %s", (value) => {
    expect(autoAnalyzeWebhooksEnabled(value)).toBe(false);
  });
});
