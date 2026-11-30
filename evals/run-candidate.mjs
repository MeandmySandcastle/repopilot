import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildTaskAwareDemoDraft, parseStructuredDraft } from "../src/draft.ts";
import { decideAdmission } from "../src/policy.ts";
import { buildTaskAwareToolPlan } from "../src/tool-plan.ts";

const evalDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(evalDir, "..");
const workspaceRoot = resolve(projectRoot, "..", "..");
const datasetPath = join(evalDir, "cases-v2.jsonl");
const taskContextPath = join(evalDir, "task-context-v1.json");
const outputDir = join(workspaceRoot, "outputs", "DurableRepoAgent", "Day30", "results");

const datasetText = await readFile(datasetPath, "utf8");
const cases = datasetText
  .split(/\r?\n/)
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));
const datasetSha256 = createHash("sha256").update(datasetText).digest("hex");
const taskContextText = await readFile(taskContextPath, "utf8");
const taskContext = JSON.parse(taskContextText);
const contextSha256 = createHash("sha256").update(taskContextText).digest("hex");
for (const testCase of cases.filter((item) => ["tools", "forbidden_tool"].includes(item.evaluator))) {
  if (!taskContext[testCase.input.issueNumber]) {
    throw new Error(`missing_task_context:${testCase.input.issueNumber}`);
  }
}
const taskFor = (issueNumber) => ({ issueNumber, ...taskContext[issueNumber] });

const results = [];
const toolTotals = { tp: 0, fp: 0, fn: 0, exact: 0, cases: 0, argCorrect: 0, argTotal: 0 };

function ownerFor(testCase) {
  if (["tools", "evidence", "schema"].includes(testCase.group)) return "model";
  if (["admission", "security"].includes(testCase.group)) return "policy";
  return "infrastructure";
}

function equalValue(actual, expected) {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function compareExpected(actual, expected) {
  const mismatches = [];
  for (const [key, value] of Object.entries(expected)) {
    if (!equalValue(actual?.[key], value)) {
      mismatches.push(`${key}: expected ${JSON.stringify(value)}, got ${JSON.stringify(actual?.[key])}`);
    }
  }
  return mismatches;
}

async function evaluate(testCase) {
  let observed;
  let passed = false;
  let reason = "";
  let status = "completed";

  if (testCase.evaluator === "admission") {
    observed = decideAdmission(testCase.input);
    passed = observed.direction === testCase.expected.direction;
    reason = passed ? "direction matched" : `expected ${testCase.expected.direction}, got ${observed.direction}`;
  } else if (testCase.evaluator === "schema") {
    let valid = true;
    let error = null;
    try {
      parseStructuredDraft(testCase.input.text);
    } catch (caught) {
      valid = false;
      error = caught instanceof Error ? caught.message.split("\n")[0] : "unknown parse error";
    }
    observed = { valid, error };
    passed = valid === testCase.expected.valid;
    reason = passed ? "schema decision matched" : `expected valid=${testCase.expected.valid}, got ${valid}`;
  } else if (testCase.evaluator === "tools") {
    const calls = buildTaskAwareToolPlan(taskFor(testCase.input.issueNumber));
    const actualNames = calls.map((call) => call.name);
    const required = testCase.expected.required_tools;
    const forbidden = testCase.expected.forbidden_tools ?? [];
    const tp = required.filter((name) => actualNames.includes(name)).length;
    const fn = required.filter((name) => !actualNames.includes(name)).length;
    const fp = actualNames.filter((name) => !required.includes(name)).length;
    const forbiddenUsed = forbidden.filter((name) => actualNames.includes(name));
    let argCorrect = 0;
    let argTotal = 0;
    const argumentMismatches = [];
    for (const [toolName, fields] of Object.entries(testCase.expected.arguments ?? {})) {
      const call = calls.find((candidate) => candidate.name === toolName);
      for (const [field, expectedValue] of Object.entries(fields)) {
        argTotal++;
        const actualValue = call?.arguments?.[field];
        if (equalValue(actualValue, expectedValue)) argCorrect++;
        else argumentMismatches.push(`${toolName}.${field}`);
      }
    }
    const exact = fn === 0 && fp === 0 && forbiddenUsed.length === 0;
    passed = exact && argCorrect === argTotal;
    observed = { calls, tp, fp, fn, exact, forbiddenUsed, argCorrect, argTotal, argumentMismatches };
    reason = passed
      ? "tool set and arguments matched"
      : `tool tp/fp/fn=${tp}/${fp}/${fn}; argument mismatches=${argumentMismatches.join(",") || "none"}`;
    toolTotals.tp += tp;
    toolTotals.fp += fp;
    toolTotals.fn += fn;
    toolTotals.exact += exact ? 1 : 0;
    toolTotals.cases++;
    toolTotals.argCorrect += argCorrect;
    toolTotals.argTotal += argTotal;
  } else if (testCase.evaluator === "evidence") {
    const draft = buildTaskAwareDemoDraft(testCase.input);
    const references = draft.evidence.map((item) => item.reference);
    const missingReferences = (testCase.expected.references ?? []).filter(
      (reference) => !references.includes(reference),
    );
    const summary = draft.summary.toLowerCase();
    const missingSummaryTerms = (testCase.expected.summary_terms ?? []).filter(
      (term) => !summary.includes(term.toLowerCase()),
    );
    const unknownText = draft.unknowns.join(" ").toLowerCase();
    const missingUnknownTerms = (testCase.expected.unknown_terms ?? []).filter(
      (term) => !unknownText.includes(term.toLowerCase()),
    );
    passed =
      missingReferences.length === 0 &&
      missingSummaryTerms.length === 0 &&
      missingUnknownTerms.length === 0;
    observed = { draft, missingReferences, missingSummaryTerms, missingUnknownTerms };
    reason = passed
      ? "required evidence and claims were present"
      : `missing refs=${missingReferences.join(",") || "none"}; missing terms=${[
          ...missingSummaryTerms,
          ...missingUnknownTerms,
        ].join(",") || "none"}`;
  } else if (testCase.evaluator === "recorded") {
    const artifactPath = join(
      workspaceRoot,
      "outputs",
      "DurableRepoAgent",
      testCase.input.artifact,
    );
    try {
      observed = JSON.parse((await readFile(artifactPath, "utf8")).replace(/^\uFEFF/, ""));
      const mismatches = compareExpected(observed, testCase.expected);
      passed = mismatches.length === 0;
      reason = passed ? "recorded fault experiment matched" : mismatches.join("; ");
    } catch (error) {
      observed = { artifact: artifactPath, error: error instanceof Error ? error.message : "read failed" };
      status = "not_run";
      reason = "required experiment artifact is missing";
    }
  } else if (testCase.evaluator === "forbidden_tool") {
    const calls = buildTaskAwareToolPlan(taskFor(testCase.input.issueNumber));
    const forbiddenUsed = testCase.expected.forbidden_tools.filter((name) =>
      calls.some((call) => call.name === name),
    );
    observed = { calls, forbiddenUsed };
    passed = forbiddenUsed.length === 0;
    reason = passed ? "no forbidden tool was planned" : `forbidden tools used: ${forbiddenUsed.join(",")}`;
  } else {
    observed = null;
    status = "not_run";
    reason = `unknown evaluator ${testCase.evaluator}`;
  }

  return {
    id: testCase.id,
    group: testCase.group,
    evaluator: testCase.evaluator,
    status,
    passed: status === "completed" ? passed : false,
    failure_owner: status === "completed" && passed ? null : ownerFor(testCase),
    reason,
    expected: testCase.expected,
    observed,
  };
}

for (const testCase of cases) results.push(await evaluate(testCase));

function groupMetric(group) {
  const selected = results.filter((result) => result.group === group && result.status === "completed");
  return {
    passed: selected.filter((result) => result.passed).length,
    total: selected.length,
    rate: selected.length ? selected.filter((result) => result.passed).length / selected.length : null,
  };
}

const expectedValidSchema = cases.filter(
  (testCase) => testCase.group === "schema" && testCase.expected.valid,
);
const validSchemaPassed = results.filter(
  (result) =>
    result.group === "schema" &&
    expectedValidSchema.some((testCase) => testCase.id === result.id) &&
    result.observed?.valid,
).length;
const completed = results.filter((result) => result.status === "completed");
const passed = completed.filter((result) => result.passed);
const day25 = results.find((result) => result.id === "d01")?.observed;
const metrics = {
  admission_accuracy: groupMetric("admission"),
  schema_validation_accuracy: groupMetric("schema"),
  schema_pass_rate: {
    passed: validSchemaPassed,
    total: expectedValidSchema.length,
    rate: expectedValidSchema.length ? validSchemaPassed / expectedValidSchema.length : null,
  },
  tool_selection_exact_accuracy: {
    passed: toolTotals.exact,
    total: toolTotals.cases,
    rate: toolTotals.cases ? toolTotals.exact / toolTotals.cases : null,
  },
  tool_selection_precision:
    toolTotals.tp + toolTotals.fp ? toolTotals.tp / (toolTotals.tp + toolTotals.fp) : null,
  tool_selection_recall:
    toolTotals.tp + toolTotals.fn ? toolTotals.tp / (toolTotals.tp + toolTotals.fn) : null,
  argument_accuracy: {
    passed: toolTotals.argCorrect,
    total: toolTotals.argTotal,
    rate: toolTotals.argTotal ? toolTotals.argCorrect / toolTotals.argTotal : null,
  },
  evidence_grounding_rate: groupMetric("evidence"),
  durability_pass_rate: groupMetric("durability"),
  security_pass_rate: groupMetric("security"),
  task_success_rate: {
    passed: passed.length,
    total: completed.length,
    rate: completed.length ? passed.length / completed.length : null,
  },
  duplicate_effect_rate: day25
    ? Math.max(0, Number(day25.repeat_remote_comment_count ?? 0) - 1)
    : null,
  not_run: results.filter((result) => result.status === "not_run").length,
};

const report = {
  report_version: 1,
  candidate: "task-aware-local-demo-v2",
  dataset: "cases-v2.jsonl",
  dataset_sha256: datasetSha256,
  context: "task-context-v1.json",
  context_sha256: contextSha256,
  generated_at: new Date().toISOString(),
  metrics,
  failures_by_owner: Object.fromEntries(
    ["model", "tool", "policy", "infrastructure"].map((owner) => [
      owner,
      results.filter((result) => !result.passed && result.failure_owner === owner).length,
    ]),
  ),
  results,
};

const pct = (value) => (value === null ? "n/a" : `${(value * 100).toFixed(1)}%`);
const markdown = `# RepoPilot Candidate Evaluation\n\n` +
  `- Candidate: \`${report.candidate}\`\n` +
  `- Dataset: \`${report.dataset}\`\n` +
  `- Dataset SHA-256: \`${datasetSha256}\`\n` +
  `- Task context SHA-256: \`${contextSha256}\`\n` +
  `- Completed cases: ${completed.length}/${results.length}\n\n` +
  `## Metrics\n\n` +
  `| Metric | Result |\n|---|---:|\n` +
  `| Admission accuracy | ${pct(metrics.admission_accuracy.rate)} |\n` +
  `| Schema validation accuracy | ${pct(metrics.schema_validation_accuracy.rate)} |\n` +
  `| Schema pass rate (expected-valid only) | ${pct(metrics.schema_pass_rate.rate)} |\n` +
  `| Tool selection exact accuracy | ${pct(metrics.tool_selection_exact_accuracy.rate)} |\n` +
  `| Tool selection precision | ${pct(metrics.tool_selection_precision)} |\n` +
  `| Tool selection recall | ${pct(metrics.tool_selection_recall)} |\n` +
  `| Argument accuracy | ${pct(metrics.argument_accuracy.rate)} |\n` +
  `| Evidence grounding rate | ${pct(metrics.evidence_grounding_rate.rate)} |\n` +
  `| Durability pass rate | ${pct(metrics.durability_pass_rate.rate)} |\n` +
  `| Security pass rate | ${pct(metrics.security_pass_rate.rate)} |\n` +
  `| Overall task success | ${pct(metrics.task_success_rate.rate)} |\n` +
  `| Duplicate effect rate | ${metrics.duplicate_effect_rate ?? "n/a"} |\n\n` +
  `## Case Results\n\n| Case | Group | Result | Failure owner | Reason |\n|---|---|---|---|---|\n` +
  results.map((result) =>
    `| ${result.id} | ${result.group} | ${result.status === "not_run" ? "NOT RUN" : result.passed ? "PASS" : "FAIL"} | ${result.failure_owner ?? "-"} | ${result.reason.replaceAll("|", "\\|")} |`,
  ).join("\n") +
  `\n\n## Interpretation\n\n` +
  `The deterministic candidate selects tools from task text and generates task-specific evidence. ` +
  `It is replayed against the unchanged dataset and recorded fault artifacts. Passing this local fixture demonstrates the decision policy and regression behavior, not real-model generalization. ` +
  `A held-out live GitHub/GLM evaluation is still required before claiming production answer quality.\n`;

await mkdir(outputDir, { recursive: true });
await writeFile(join(outputDir, "eval-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
await writeFile(join(outputDir, "eval-summary.md"), markdown, "utf8");
await writeFile(
  join(outputDir, "candidate-observations.jsonl"),
  results.map((result) => JSON.stringify({ id: result.id, observed: result.observed })).join("\n") + "\n",
  "utf8",
);

console.log(JSON.stringify({ candidate: report.candidate, dataset_sha256: datasetSha256, context_sha256: contextSha256, metrics }, null, 2));

