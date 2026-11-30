import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { HttpGitHubReadClient } from "../src/github-tools.ts";

const here = dirname(fileURLToPath(import.meta.url));
const datasetPath = join(here, "heldout-repositories-v2.json");
const datasetBytes = await readFile(datasetPath);
const dataset = JSON.parse(datasetBytes.toString("utf8"));
const datasetHash = createHash("sha256").update(datasetBytes).digest("hex");
const client = new HttpGitHubReadClient(process.env.GITHUB_TOKEN);
const results = [];

function elapsed(start) {
  return Math.round((performance.now() - start) * 100) / 100;
}

function percentile(values, fraction) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

for (const testCase of dataset.cases) {
  const started = performance.now();
  const result = {
    id: testCase.id,
    repository: testCase.repository,
    assertions: {},
    evidence: {},
    errors: [],
    tasks: [],
  };
  try {
    const fileStarted = performance.now();
    const file = await client.readFile(
      testCase.repository,
      testCase.read_path,
      testCase.default_ref,
      64_000,
    );
    result.evidence.file = {
      path: file.path,
      ref: file.ref,
      size: file.size,
      truncated: file.truncated,
      latency_ms: elapsed(fileStarted),
    };
    result.assertions.file_reference_matches =
      file.path === testCase.read_path && file.ref === testCase.default_ref;
    result.assertions.expected_terms_present = testCase.expected_terms.every((term) =>
      file.content.toLowerCase().includes(term.toLowerCase()),
    );
    result.tasks.push({
      id: `${testCase.id}:identify-file`,
      type: "file_identity",
      passed: result.assertions.file_reference_matches && result.assertions.expected_terms_present,
      reference: `${testCase.repository}/${testCase.read_path}@${testCase.default_ref}`,
    });

    const listStarted = performance.now();
    const issues = await client.listIssues(testCase.repository, "open", 5);
    result.evidence.issue_list = {
      count: Array.isArray(issues) ? issues.length : 0,
      latency_ms: elapsed(listStarted),
      urls: Array.isArray(issues)
        ? issues.slice(0, 5).map((issue) => issue.html_url).filter(Boolean)
        : [],
    };
    result.assertions.issue_list_nonempty = Array.isArray(issues) && issues.length > 0;
    result.tasks.push({
      id: `${testCase.id}:discover-issue`,
      type: "issue_discovery",
      passed: result.assertions.issue_list_nonempty,
      references: result.evidence.issue_list.urls,
    });

    const firstIssue = Array.isArray(issues)
      ? issues.find((issue) => Number.isSafeInteger(issue.number))
      : undefined;
    if (firstIssue) {
      const issueStarted = performance.now();
      const detail = await client.getIssue(testCase.repository, firstIssue.number);
      result.evidence.issue_detail = {
        number: detail.number,
        url: detail.html_url,
        state: detail.state,
        latency_ms: elapsed(issueStarted),
      };
      result.assertions.issue_detail_matches = detail.number === firstIssue.number;
      result.tasks.push({
        id: `${testCase.id}:read-issue`,
        type: "issue_detail",
        passed: result.assertions.issue_detail_matches,
        reference: detail.html_url,
      });
    } else {
      result.assertions.issue_detail_matches = false;
      result.errors.push("No issue number was available for detail lookup.");
      result.tasks.push({
        id: `${testCase.id}:read-issue`,
        type: "issue_detail",
        passed: false,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    result.errors.push(message);
    const expectedTaskTypes = ["file_identity", "issue_discovery", "issue_detail"];
    for (const type of expectedTaskTypes) {
      if (!result.tasks.some((task) => task.type === type)) {
        result.tasks.push({
          id: `${testCase.id}:${type.replaceAll("_", "-")}`,
          type,
          passed: false,
          error: message,
        });
      }
    }
  }
  result.latency_ms = elapsed(started);
  result.passed =
    result.errors.length === 0 && Object.values(result.assertions).every(Boolean);
  results.push(result);
}

const latencies = results.map((result) => result.latency_ms);
const assertionValues = results.flatMap((result) => Object.values(result.assertions));
const taskValues = results.flatMap((result) => result.tasks);
const report = {
  schema_version: 2,
  dataset: dataset.dataset,
  dataset_sha256: datasetHash,
  frozen_at: dataset.frozen_at,
  evaluated_at: new Date().toISOString(),
  adapter: "HttpGitHubReadClient",
  token_used: Boolean(process.env.GITHUB_TOKEN),
  summary: {
    cases: results.length,
    passed_cases: results.filter((result) => result.passed).length,
    case_pass_rate: results.filter((result) => result.passed).length / results.length,
    assertions: assertionValues.length,
    passed_assertions: assertionValues.filter(Boolean).length,
    assertion_pass_rate: assertionValues.filter(Boolean).length / assertionValues.length,
    tasks: taskValues.length,
    passed_tasks: taskValues.filter((task) => task.passed).length,
    task_pass_rate: taskValues.filter((task) => task.passed).length / taskValues.length,
    p95_latency_ms: percentile(latencies, 0.95),
  },
  scope:
    "Thirty-six frozen live tasks across twelve unfamiliar repositories. This measures adapter behavior and evidence references; it does not measure LLM answer quality or repository write safety.",
  results,
};

const resultsDirectory = join(here, "results");
await mkdir(resultsDirectory, { recursive: true });
await writeFile(join(resultsDirectory, "heldout-live-latest.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.summary, null, 2));
if (report.summary.case_pass_rate !== 1 || report.summary.task_pass_rate !== 1) {
  process.exitCode = 1;
}
