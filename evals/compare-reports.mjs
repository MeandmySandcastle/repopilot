import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = resolve(projectRoot, "..", "..");
const baselinePath = join(workspaceRoot, "outputs", "DurableRepoAgent", "Day27", "results", "eval-report.json");
const candidatePath = join(workspaceRoot, "outputs", "DurableRepoAgent", "Day30", "results", "eval-report.json");
const outputDir = join(workspaceRoot, "outputs", "DurableRepoAgent", "Day30", "results");

const baseline = JSON.parse(await readFile(baselinePath, "utf8"));
const candidate = JSON.parse(await readFile(candidatePath, "utf8"));

if (baseline.dataset_sha256 !== candidate.dataset_sha256) {
  throw new Error("dataset_hash_mismatch: baseline and candidate did not use the same frozen cases");
}
if (!baseline.context_sha256 || baseline.context_sha256 !== candidate.context_sha256) {
  throw new Error("context_hash_mismatch: baseline and candidate did not use the same task context");
}

const ids = (report) => report.results.map((result) => result.id).sort();
if (JSON.stringify(ids(baseline)) !== JSON.stringify(ids(candidate))) {
  throw new Error("case_set_mismatch: baseline and candidate evaluated different cases");
}

const metricKeys = [
  "tool_selection_exact_accuracy",
  "tool_selection_precision",
  "tool_selection_recall",
  "argument_accuracy",
  "evidence_grounding_rate",
  "task_success_rate",
];
const rate = (metric) => (typeof metric === "number" ? metric : metric?.rate ?? null);
const metrics = Object.fromEntries(
  metricKeys.map((key) => {
    const before = rate(baseline.metrics[key]);
    const after = rate(candidate.metrics[key]);
    return [key, { baseline: before, candidate: after, delta: before === null || after === null ? null : after - before }];
  }),
);
const fixedCases = candidate.results
  .filter((result) => result.passed && !baseline.results.find((old) => old.id === result.id)?.passed)
  .map((result) => result.id);
const regressions = candidate.results
  .filter((result) => !result.passed && baseline.results.find((old) => old.id === result.id)?.passed)
  .map((result) => result.id);

const comparison = {
  dataset_sha256: baseline.dataset_sha256,
  context_sha256: baseline.context_sha256,
  baseline: baseline.candidate,
  candidate: candidate.candidate,
  metrics,
  fixed_cases: fixedCases,
  regressions,
  conclusion:
    regressions.length === 0
      ? "candidate improved the frozen local fixture without observed regression"
      : "candidate introduced regression on the frozen local fixture",
  limitation:
    "This comparison covers deterministic local fixtures and recorded fault artifacts; it does not prove live-model or unseen-repository quality.",
};

const pct = (value) => (value === null ? "n/a" : `${(value * 100).toFixed(1)}%`);
const rows = Object.entries(metrics)
  .map(([key, value]) => `| ${key} | ${pct(value.baseline)} | ${pct(value.candidate)} | ${pct(value.delta)} |`)
  .join("\n");
const markdown = `# RepoPilot Baseline vs Candidate\n\n` +
  `- Frozen dataset SHA-256: \`${comparison.dataset_sha256}\`\n` +
  `- Frozen task context SHA-256: \`${comparison.context_sha256}\`\n` +
  `- Fixed cases: ${fixedCases.join(", ") || "none"}\n` +
  `- Regressions: ${regressions.join(", ") || "none"}\n\n` +
  `| Metric | Baseline | Candidate | Delta |\n|---|---:|---:|---:|\n${rows}\n\n` +
  `## Conclusion\n\n${comparison.conclusion}.\n\n` +
  `## Evidence boundary\n\n${comparison.limitation}\n`;

await mkdir(outputDir, { recursive: true });
await writeFile(join(outputDir, "comparison.json"), JSON.stringify(comparison, null, 2) + "\n", "utf8");
await writeFile(join(outputDir, "comparison.md"), markdown, "utf8");
console.log(JSON.stringify(comparison, null, 2));
