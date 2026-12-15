import { describe, it, expect } from "vitest";
import { fauxToolCall, fauxAssistantMessage, type Message } from "@earendil-works/pi-ai";
import { groundedDraft } from "../src/evidence";
import { buildTaskAwareToolPlan } from "../src/tool-plan";
import { FixtureGitHubReadClient } from "../src/github-tools";

const ticket = {
  subjectTitle: "Setup",
  body: "Where is the setup command?",
  repository: "org/example",
  eventName: "issues",
  eventAction: "opened",
  subjectNumber: 19,
};
const call = fauxToolCall("github_read_file", { path: "README.md", ref: "main" });
const request = fauxAssistantMessage([call], { stopReason: "toolUse" });
const result = (
  opts: {
    content?: string;
    repo?: string;
    id?: string;
    truncated?: boolean;
    error?: boolean;
    path?: string;
  } = {},
): Message => ({
  role: "toolResult",
  toolName: call.name,
  toolCallId: opts.id ?? call.id,
  isError: opts.error ?? false,
  timestamp: 1,
  content: [
    {
      type: "text",
      text: JSON.stringify({
        ok: true,
        tool: call.name,
        repository: opts.repo ?? ticket.repository,
        untrusted_repository_data: true,
        data: {
          path: opts.path ?? "README.md",
          ref: "main",
          truncated: opts.truncated ?? false,
          content: opts.content ?? "npm install chalk",
        },
      }),
    },
  ],
});

describe("runtime evidence boundary", () => {
  it("changes the quoted command when the read result changes", () => {
    for (const content of ["pnpm add chalk", "npm install kleur"]) {
      const draft = groundedDraft(ticket, [call], [request, result({ content })]);
      expect(draft.evidence).toHaveLength(1);
      expect(draft.reply_draft).toContain(content);
    }
  });
  it.each([
    { repo: "org/other" },
    { id: "unrelated" },
    { path: "LICENSE" },
    { truncated: true },
    { error: true },
    { content: "setup guide placeholder" },
    { content: "npm install demo && echo example" },
  ])("rejects unusable tool data %#", (opts) => {
    const draft = groundedDraft(ticket, [call], [request, result(opts)]);
    expect(draft.reply_draft).toMatch(/^UNVERIFIED/);
    expect(draft.evidence).toEqual([]);
    expect(draft.unknowns.length).toBeGreaterThan(0);
  });
  it("ignores matching evidence from an earlier turn", () => {
    const draft = groundedDraft(ticket, [call], [request, result(), request]);
    expect(draft.evidence).toHaveLength(0);
  });
  it("does not synthesize a workflow for an absent file", async () => {
    await expect(
      new FixtureGitHubReadClient().readFile("org/a", "src/none.ts", "main", 2048),
    ).rejects.toMatchObject({ code: "file_not_found" });
  });
  it("does not plan a direct read of an unsafe or sensitive path", () => {
    for (const body of ["../local.ts", "/tmp/file.ts", "secret.json", "config/password.json"]) {
      const plan = buildTaskAwareToolPlan({ issueNumber: 2, subjectTitle: "Question", body });
      expect(plan.some((c) => c.name === "github_read_file")).toBe(false);
    }
  });
});
