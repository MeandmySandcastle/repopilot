import { describe, expect, it } from "vitest";

import { decideAdmission } from "../src/policy";

const base = {
  signatureValid: true,
  repositoryAllowed: true,
  senderAllowed: true,
  addressedToAgent: true,
} as const;

describe("decideAdmission", () => {
  it("accepts an authorized direct request", () => {
    expect(decideAdmission(base).direction).toBe("accept");
  });

  it("rejects an invalid webhook signature before other fields", () => {
    expect(decideAdmission({ ...base, signatureValid: false }).direction).toBe("reject");
  });

  it("rejects an unauthorized sender", () => {
    expect(decideAdmission({ ...base, senderAllowed: false }).direction).toBe("reject");
  });

  it("ignores an unaddressed event with no rule", () => {
    expect(decideAdmission({ ...base, addressedToAgent: false }).direction).toBe("ignore");
  });

  it("records a proactive match in dry-run mode without accepting work", () => {
    expect(
      decideAdmission({
        ...base,
        addressedToAgent: false,
        proactiveRuleMatched: true,
        proactiveMode: "dry_run",
      }).direction,
    ).toBe("dry_run");
  });
});

