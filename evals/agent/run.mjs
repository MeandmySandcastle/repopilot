import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { evaluate, score, summarize } from "./bench.mjs";
import { RepositoryModelRuntime } from "../../src/model-runtime.ts";

const mode = process.argv[2] ?? "local-demo";
if (!["glm", "local-demo"].includes(mode)) throw Error("Expected local-demo or glm");
if (mode === "glm" && !process.env.GLM_API_KEY?.trim()) {
  console.error("GLM_API_KEY is missing. No requests sent. No result written.");
  process.exit(2);
}
const repeat = Number(process.env.EVAL_REPEATS ?? 1);
if (!Number.isInteger(repeat) || repeat < 1 || repeat > 5) throw Error("EVAL_REPEATS must be 1..5");
const config = {
  MODEL_MODE: mode,
  GLM_MODEL: process.env.GLM_MODEL,
  GLM_API_KEY: mode === "glm" ? process.env.GLM_API_KEY : undefined,
};
const runtime = new RepositoryModelRuntime(config);
const base = new URL("./", import.meta.url);
const data = await readFile(new URL("tasks.json", base));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const hash = sha(data);
if (hash !== "6494f9af27bf9fcf513eb913370a02ef7433643046dac08acb766890a051b553")
  throw Error("Dataset drift");
const cases = JSON.parse(data);
const rows = [];
const versions = {};
for (const path of [
  "bench.mjs",
  "run.mjs",
  "../../src/tool-plan.ts",
  "../../src/model-runtime.ts",
  "../../src/draft.ts",
  "../../src/github-tools.ts",
  "../../package-lock.json",
]) {
  versions[path] = sha(await readFile(new URL(path, base)));
}
try {
  versions["../../src/evidence.ts"] = sha(await readFile(new URL("../../src/evidence.ts", base)));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
let commit = null;
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: base,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
const report = {
  mode,
  model: runtime.model.id,
  repeat,
  commit,
  versions,
  taskSHA256: hash,
  scope: "Synthetic read-only snapshots. Exact literal checks, not a semantic correctness score.",
  generatedAt: new Date().toISOString(),
  rows,
};
const dest = new URL("../results/agent/", base);
await mkdir(dest, { recursive: true });
const output = new URL(mode + "-" + Date.now() + ".json", dest);
for (let i = 0; i < repeat; i++) {
  for (const { id, split, group, task, snapshot, expected } of cases) {
    const { trace, draft, error, turns, elapsedMs, tokens } = await evaluate(
      { task, snapshot },
      config,
    );
    const result = {
      id,
      split,
      group,
      repeat: i + 1,
      turns,
      elapsedMs,
      tokens,
      error: error ?? null,
      calls: trace.map(({ name, target, ok }) => ({ name, target, ok })),
      ...score(expected, trace, draft),
    };
    rows.push(result);
    console.log(id, result.pass ? "PASS" : "FAIL", error ?? "", trace.length + " calls");
    // Stop on provider failures rather than billing retries for the rest of the suite.
    if (
      mode === "glm" &&
      ["model_error", "model_aborted", "provider_or_runtime_error", "timeout"].includes(error)
    ) {
      await writeFile(output, JSON.stringify({ ...report, incomplete: true }, null, 2) + "\n");
      console.error("Provider unavailable. Partial run excluded from aggregate metrics.");
      process.exit(2);
    }
  }
}
for (const split of ["dev", "test"])
  report[split] = summarize(rows.filter((r) => r.split === split));
console.log({ dev: report.dev, test: report.test });
await writeFile(output, JSON.stringify(report, null, 2) + "\n");
console.log("Report:", output.pathname);
if (rows.some((r) => r.error)) process.exitCode = 1;
