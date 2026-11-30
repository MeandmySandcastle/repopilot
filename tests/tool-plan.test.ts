import { describe, expect, it } from "vitest";

import { buildTaskAwareToolPlan } from "../src/tool-plan";

const names = (title: string, body: string) =>
  buildTaskAwareToolPlan({ issueNumber: 42, subjectTitle: title, body }).map(
    (call) => call.name,
  );

describe("task-aware local tool planning", () => {
  it("reads README for an installation documentation request", () => {
    const calls = buildTaskAwareToolPlan({
      issueNumber: 42,
      subjectTitle: "How do I install this package?",
      body: "Please point me to the docs.",
    });

    expect(calls.map((call) => call.name)).toEqual([
      "github_get_issue",
      "github_search_code",
      "github_read_file",
    ]);
    expect(calls[1]?.arguments.query).toBe("installation documentation");
    expect(calls[2]?.arguments.path).toBe("README.md");
  });

  it("uses only check and search evidence for a generic CI regression", () => {
    expect(names("Pipeline regression", "Investigate the failing CI check")).toEqual([
      "github_list_check_runs",
      "github_search_code",
    ]);
  });

  it("keeps the comprehensive evidence plan for a Windows cache failure", () => {
    expect(names("Windows cache failure", "CI fails after checkout")).toHaveLength(5);
  });

  it("falls back to the issue for an unclassified request", () => {
    expect(names("Question", "Can you clarify this behavior?")).toEqual([
      "github_get_issue",
    ]);
  });
});
