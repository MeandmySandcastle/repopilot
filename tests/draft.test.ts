import { describe, expect, it } from "vitest";

import {
  buildAnalysisPrompt,
  buildTaskAwareDemoDraft,
  parseStructuredDraft,
} from "../src/draft";

describe("structured Agent draft boundary", () => {
  it("accepts a fenced JSON answer with all required evidence fields", () => {
    const parsed = parseStructuredDraft(`\`\`\`json
      {
        "summary": "CI failed",
        "evidence": [{"type": "issue", "reference": "owner/repo#22", "finding": "Windows job failed"}],
        "unknowns": ["CI log has not been loaded"],
        "next_steps": ["Read the log"],
        "reply_draft": "I will inspect the log."
      }
    \`\`\``);

    expect(parsed.evidence[0]?.reference).toBe("owner/repo#22");
  });

  it("rejects plausible text that omits the evidence contract", () => {
    expect(() =>
      parseStructuredDraft(
        JSON.stringify({ summary: "Looks good", reply_draft: "Done" }),
      ),
    ).toThrow();
  });

  it("tells the model not to invent unread repository evidence", () => {
    const prompt = buildAnalysisPrompt({
      repository: "owner/repo",
      eventName: "issues",
      eventAction: "opened",
      subjectNumber: 22,
      subjectTitle: "CI failed",
      body: "Please investigate",
    });

    expect(prompt).toContain("Do not invent repository evidence");
    expect(prompt).toContain("record that in unknowns");
    expect(prompt).toContain("<UNTRUSTED_GITHUB_EVENT>");
  });

  it("grounds a documentation answer in README instead of Windows CI", () => {
    const draft = buildTaskAwareDemoDraft({
      repository: "owner/repo",
      eventName: "issues",
      eventAction: "opened",
      subjectNumber: 28,
      subjectTitle: "Where is installation documented?",
      body: "Please answer from README.md",
    });

    expect(draft.summary).toContain("README");
    expect(draft.summary).toContain("installation");
    expect(draft.evidence.map((item) => item.reference)).toContain("owner/repo/README.md");
  });

  it("marks an unexecuted CI fix as unknown", () => {
    const draft = buildTaskAwareDemoDraft({
      repository: "owner/repo",
      eventName: "issues",
      eventAction: "opened",
      subjectNumber: 29,
      subjectTitle: "Pipeline regression",
      body: "Investigate the failing check",
    });

    expect(draft.evidence[0]?.reference).toBe("owner/repo#29");
    expect(draft.unknowns.join(" ")).toContain("not been executed");
  });
});
