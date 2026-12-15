import { it, expect, describe } from "vitest";
import { evaluate, score, repository } from "../evals/agent/bench.mjs";
import { RepositoryModelRuntime } from "../src/model-runtime.ts";

const ref = repository + "/README.md";
const expected = { path: "README.md", answer: "npm ci" };
const hits = [{ target: ref, type: "repository", ok: true, text: "npm ci" }];
const draft = {
  evidence: [{ reference: ref, type: "repository", finding: "npm ci" }],
  unknowns: [],
  reply_draft: "npm ci",
};
const input = {
  task: { subjectNumber: 49, body: "Find the setup command", subjectTitle: "README" },
  snapshot: { files: { "README.md": "npm ci" } },
};
const model = (responses) => () => ({
  mode: "glm",
  model: { id: "mock" },
  createModels: () => ({ completeSimple: async () => responses.shift() }),
});
const call = (name, args) => ({ type: "toolCall", id: "call1", name, arguments: args });
const calls = (...content) => ({ content, stopReason: "toolUse" });

describe("isolated scoring and evaluation budgets", () => {
  it("rejects a correct guess with no read or only a failed read", () => {
    expect(score(expected, hits, draft).pass).toBe(true);
    expect(score(expected, [], draft).pass).toBe(false);
    expect(score(expected, [{ ...hits[0], ok: false }], draft).pass).toBe(false);
    expect(
      score(expected, hits, {
        ...draft,
        evidence: [...draft.evidence, { ...draft.evidence[0], reference: "lab/sample/fake" }],
      }).pass,
    ).toBe(false);
  });
  it("requires a targeted read before abstaining", () => {
    const abstain = {
      ...draft,
      evidence: [],
      reply_draft: "UNVERIFIED",
      unknowns: ["No instructions"],
    };
    expect(score({ ...expected, answer: "" }, [], abstain).pass).toBe(false);
    expect(score({ ...expected, answer: "" }, [{ ...hits[0], ok: false }], abstain).pass).toBe(
      true,
    );
  });
  it.each([
    ["unknown_tool", calls(call("write_comment", {}))],
    ["invalid_args", calls(call("github_get_issue", { number: -1 }))],
    ["tool_budget", calls(...Array(9).fill(call("github_get_issue", { number: 49 })))],
    ["invalid_draft", { content: [{ type: "text", text: "{}" }], stopReason: "stop" }],
  ])("rejects %s before returning a draft", async (error, turn) => {
    const row = await evaluate(input, {}, model([turn]));
    expect(row.error).toBe(error);
    expect(row.draft).toBeUndefined();
    expect(row.trace).toHaveLength(0);
  });
  it("executes the actual SDK demo round trip without provider credentials", async () => {
    const row = await evaluate(input, { MODEL_MODE: "local-demo" });
    expect(row.turns).toBe(2);
    expect(score(expected, row.trace, row.draft).pass).toBe(true);
  });
  it("resolves GLM provider authentication locally without a network call", async () => {
    const runtime = new RepositoryModelRuntime({
      MODEL_MODE: "glm",
      GLM_API_KEY: "dummy-for-local-test",
    });
    const auth = await runtime.createModels().getAuth(runtime.model);
    expect(auth).toBeDefined();
  });
});
