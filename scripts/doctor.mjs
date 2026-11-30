import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const strict = process.argv.includes("--strict");
const checks = [];

const record = (name, status, detail) => checks.push({ name, status, detail });
const exists = async (path) => {
  try {
    await access(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
};
const parseEnv = (text) => Object.fromEntries(
  text.split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const at = line.indexOf("=");
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    }),
);
const placeholder = (value) => !value || /^(replace-|your-|changeme)/i.test(value);

for (const relative of ["package.json", "wrangler.jsonc", "evals/cases-v2.jsonl", "evals/task-context-v1.json", "evals/heldout-repositories-v1.json"]) {
  record(relative, (await exists(resolve(root, relative))) ? "PASS" : "FAIL", "required project file");
}

const varsPath = resolve(root, ".dev.vars");
const examplePath = resolve(root, ".dev.vars.example");
const hasVars = await exists(varsPath);
const source = hasVars ? varsPath : examplePath;
const env = parseEnv(await readFile(source, "utf8"));
record("runtime config", hasVars ? "PASS" : strict ? "FAIL" : "WARN", hasVars ? ".dev.vars found" : "using schema from .dev.vars.example");
record("WEBHOOK_SECRET", placeholder(env.WEBHOOK_SECRET) ? (strict ? "FAIL" : "WARN") : "PASS", "must be a non-placeholder secret for live webhook verification");

const modelMode = (env.MODEL_MODE || "local-demo").toLowerCase();
record("MODEL_MODE", ["local-demo", "glm"].includes(modelMode) ? "PASS" : "FAIL", modelMode);
if (modelMode === "glm") {
  record("GLM_API_KEY", placeholder(env.GLM_API_KEY) ? "FAIL" : "PASS", "required only in glm mode");
}

const githubMode = (env.GITHUB_READ_MODE || "fixture").toLowerCase();
record("GITHUB_READ_MODE", ["fixture", "http"].includes(githubMode) ? "PASS" : "FAIL", githubMode);
if (githubMode === "http") {
  record("GITHUB_TOKEN", placeholder(env.GITHUB_TOKEN) ? "FAIL" : "PASS", "required by this project for live REST reads");
}

const githubWriteMode = (env.GITHUB_WRITE_MODE || "fixture").toLowerCase();
record("GITHUB_WRITE_MODE", ["fixture", "http"].includes(githubWriteMode) ? "PASS" : "FAIL", githubWriteMode);
if (githubWriteMode === "http") {
  record(
    "GITHUB_WRITE_TOKEN",
    placeholder(env.GITHUB_WRITE_TOKEN) ? "FAIL" : "PASS",
    "must be a fine-grained token limited to the sandbox repository",
  );
  const writeRepositories = (env.GITHUB_WRITE_REPOSITORIES || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  record(
    "GITHUB_WRITE_REPOSITORIES",
    writeRepositories.length > 0 && writeRepositories.every((value) => /^[^/]+\/[^/]+$/.test(value)) ? "PASS" : "FAIL",
    writeRepositories.length ? writeRepositories.join(",") : "explicit allowlist required",
  );
}

const hasLangfusePublic = !placeholder(env.LANGFUSE_PUBLIC_KEY);
const hasLangfuseSecret = !placeholder(env.LANGFUSE_SECRET_KEY);
record(
  "Langfuse pair",
  hasLangfusePublic === hasLangfuseSecret ? "PASS" : "FAIL",
  hasLangfusePublic ? "both keys must be configured" : "disabled; local traces remain available",
);

for (const check of checks) console.log(`${check.status.padEnd(4)} ${check.name}: ${check.detail}`);
const failed = checks.filter((check) => check.status === "FAIL");
if (failed.length) {
  console.error(`\nDoctor failed: ${failed.length} blocking check(s).`);
  process.exitCode = 1;
} else {
  console.log(`\nDoctor passed with ${checks.filter((check) => check.status === "WARN").length} warning(s).`);
}
