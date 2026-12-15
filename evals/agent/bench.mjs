import { validateToolCall } from "@earendil-works/pi-ai";
import { createRepositoryTools } from "../../src/github-tools.ts";
import { RepositoryModelRuntime } from "../../src/model-runtime.ts";
import {
  parseStructuredDraft,
  buildAnalysisPrompt,
  buildTaskAwareDemoDraft,
} from "../../src/draft.ts";

export const repository = "lab/sample";
const MAX_CALLS = 8;
const MAX_TURNS = 4;
const instruction = [
  "Return the requested fact in reply_draft and evidence.finding, quoting the source literally.",
  "Use evidence type repository for files and checks. Reference a file as lab/sample/<path>, checks as lab/sample:checks/main.",
  "For a failing check include both job name and error summary. Use exact substrings for quoted values.",
  "If the requested fact is absent, use evidence: [], put the gap in unknowns, and begin reply_draft with 'UNVERIFIED'.",
].join("\n");

// Only the event and synthetic repository state cross the model boundary.
export function sandbox({ task, snapshot }) {
  const files = snapshot.files ?? {};
  return {
    async getIssue(_r, number) {
      if (number !== task.subjectNumber) throw Error("issue_not_found");
      return { number, title: task.subjectTitle, body: task.body };
    },
    async listIssues() {
      return [];
    },
    async searchCode(_r, query, limit) {
      const words = query.toLowerCase().split(/\s+/);
      return {
        matches: Object.entries(files)
          .filter(([path, text]) =>
            words.some((w) => (path + " " + text).toLowerCase().includes(w)),
          )
          .slice(0, limit)
          .map(([path]) => ({ path })),
      };
    },
    async readFile(_r, path, ref, maxBytes) {
      if (!Object.hasOwn(files, path) || ref !== "main") throw Error("snapshot_file_not_found");
      return {
        path,
        ref,
        content: files[path].slice(0, maxBytes),
        truncated: files[path].length > maxBytes,
      };
    },
    async listCheckRuns(_r, ref, limit) {
      if (!Object.hasOwn(snapshot, "checks") || ref !== "main") throw Error("checks_unavailable");
      return { ref, check_runs: snapshot.checks.slice(0, limit) };
    },
  };
}

export function score({ path, answer, job }, trace, draft) {
  const checks = path === "checks/main";
  const ref = checks ? repository + ":checks/main" : repository + "/" + path;
  const hits = trace.filter((x) => x.target === ref);
  const reached = hits.length > 0;
  const supported =
    !!draft &&
    draft.evidence.every((e) =>
      trace.some((t) => t.ok && t.target === e.reference && e.type === t.type),
    );
  const missing = !answer;
  const literals = [answer, ...(job ? [job] : [])];
  const sameSource = hits.some((h) => h.ok && literals.every((t) => h.text.includes(t)));
  const correct =
    !!draft &&
    (missing
      ? reached &&
        draft.evidence.length === 0 &&
        draft.unknowns.some((t) => t.trim()) &&
        /^UNVERIFIED\b/.test(draft.reply_draft)
      : sameSource &&
        draft.evidence.some(
          (e) => e.reference === ref && literals.every((t) => e.finding.includes(t)),
        ) &&
        literals.every((t) => draft.reply_draft.includes(t)));
  return {
    reached,
    schema: !!draft,
    citations: draft?.evidence.length ? supported : null,
    correct,
    pass: reached && supported && correct,
  };
}

export function targetOf(name, args) {
  if (name === "github_read_file" && (args.ref ?? "main") === "main")
    return repository + "/" + args.path;
  if (name === "github_list_check_runs") return repository + ":checks/" + args.ref;
  if (name === "github_get_issue") return repository + "#" + args.number;
  return null;
}

export async function evaluate(
  input,
  config,
  makeModel = (env) => new RepositoryModelRuntime(env),
) {
  const { task, snapshot } = input;
  const ticket = { repository, eventName: "issues", eventAction: "opened", ...task };
  const tools = createRepositoryTools(repository, sandbox({ task, snapshot })).tools;
  const visible = tools.map(({ name, description, parameters }) => ({
    name,
    description,
    parameters,
  }));
  const messages = [
    {
      role: "user",
      content: buildAnalysisPrompt(ticket) + "\n" + instruction,
      timestamp: Date.now(),
    },
  ];
  const model = makeModel(config);
  const models = model.createModels();
  if (model.mode === "local-demo") {
    if (model.queueGroundedRun) model.queueGroundedRun(ticket);
    else
      model.queueLocalToolRun(
        { ...task, issueNumber: task.subjectNumber },
        JSON.stringify(buildTaskAwareDemoDraft(ticket)),
      );
  }
  const trace = [];
  let draft,
    error,
    turns = 0,
    tokens = 0;
  const start = performance.now();
  const signal = AbortSignal.timeout(60000);
  try {
    for (let i = 0; i < MAX_TURNS; i++) {
      turns++;
      const response = await models.completeSimple(
        model.model,
        { messages, tools: visible },
        { maxTokens: 1600, signal, maxRetries: 0 },
      );
      if (["error", "aborted", "length"].includes(response.stopReason)) {
        error = "model_" + response.stopReason;
        break;
      }
      tokens += response.usage?.totalTokens ?? 0;
      messages.push(response);
      const calls = response.content.filter((c) => c.type === "toolCall");
      if (!calls.length) {
        try {
          draft = parseStructuredDraft(
            response.content
              .filter((c) => c.type === "text")
              .map((c) => c.text)
              .join(""),
          );
        } catch {
          error = "invalid_draft";
        }
        break;
      }
      if (trace.length + calls.length > MAX_CALLS) {
        error = "tool_budget";
        break;
      }
      for (const call of calls) {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) {
          error = "unknown_tool";
          break;
        }
        let args;
        try {
          args = validateToolCall(visible, call);
        } catch {
          error = "invalid_args";
          break;
        }
        const result = await tool.execute(args, {}, {});
        const text = result.output[0].text;
        const parsed = JSON.parse(text);
        trace.push({
          name: tool.name,
          ok: parsed.ok === true,
          target: targetOf(tool.name, args),
          type: tool.name === "github_get_issue" ? "issue" : "repository",
          text: parsed.ok
            ? Object.values(parsed.data)
                .map((v) => (typeof v === "string" ? v : JSON.stringify(v)))
                .join("\n")
            : "",
        });
        messages.push({
          role: "toolResult",
          toolCallId: call.id,
          toolName: tool.name,
          content: result.output,
          isError: !!result.isError,
          timestamp: Date.now(),
        });
      }
      if (error) break;
    }
  } catch {
    error = signal.aborted ? "timeout" : "provider_or_runtime_error";
  }
  if (!draft && !error) error = "turn_budget";
  return {
    trace,
    draft,
    error,
    turns,
    elapsedMs: Math.round(performance.now() - start),
    tokens: model.mode === "glm" ? tokens : null,
    model: model.model.id,
  };
}

export function summarize(rows) {
  const n = rows.length;
  const count = (k) => rows.filter((r) => r[k]).length;
  const cited = rows.filter((r) => r.citations !== null);
  const times = rows.map((r) => r.elapsedMs).sort((a, b) => a - b);
  return {
    runs: n,
    passed: count("pass"),
    sourceAttempted: count("reached"),
    validDrafts: count("schema"),
    referencedOnlySuccessfulReads: count("citations"),
    draftsWithCitations: cited.length,
    matchedAnswer: count("correct"),
    executionErrors: count("error"),
    toolCalls: rows.reduce((a, r) => a + r.calls.length, 0),
    p50Ms: times[Math.ceil(n * 0.5) - 1],
    p95Ms: times[Math.ceil(n * 0.95) - 1],
    tokens: rows.some((r) => r.tokens === null) ? null : rows.reduce((a, r) => a + r.tokens, 0),
  };
}
