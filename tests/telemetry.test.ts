import { describe, expect, it } from "vitest";

import { sanitizeTelemetryValue } from "../src/telemetry";

describe("telemetry data boundary", () => {
  it("redacts credentials recursively before persistence or export", () => {
    expect(
      sanitizeTelemetryValue({
        repository: "owner/repo",
        authorization: "Bearer secret",
        nested: { apiKey: "key-value", token_count: 12 },
      }),
    ).toEqual({
      repository: "owner/repo",
      authorization: "[REDACTED]",
      nested: { apiKey: "[REDACTED]", token_count: 12 },
    });
  });

  it("bounds large strings and arrays", () => {
    const sanitized = sanitizeTelemetryValue({ text: "x".repeat(3_000), values: Array(100).fill(1) }) as {
      text: string;
      values: number[];
    };
    expect(sanitized.text).toHaveLength(2_000);
    expect(sanitized.values).toHaveLength(50);
  });
});
