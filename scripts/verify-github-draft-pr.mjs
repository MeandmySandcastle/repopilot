import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { HttpGitHubDraftPrPublisher } from "../src/github-draft-pr-publisher.ts";

const token = process.env.GITHUB_WRITE_TOKEN;
const repository = (process.env.GITHUB_WRITE_REPOSITORY ?? "").toLowerCase();
if (!token || !repository) {
  throw new Error("Set GITHUB_WRITE_TOKEN and GITHUB_WRITE_REPOSITORY before verification.");
}

const effectKey = "github.draft_pr:repopilot-staging:v1";
const action = {
  type: "github.draft_pr",
  repository,
  base: "main",
  branch: "repopilot/draft-pr-staging-v1",
  path: "artifacts/repopilot-draft-pr-staging.md",
  content: [
    "# RepoPilot Draft PR staging evidence",
    "",
    "This file was proposed through RepoPilot's constrained Draft PR publisher.",
    "The action is repository-allowlisted, single-file, human-reviewable, and remotely idempotent.",
    "",
  ].join("\n"),
  commitMessage: "docs: add RepoPilot Draft PR staging evidence",
  title: "docs: add RepoPilot Draft PR staging evidence",
  body: "Staging verification for RepoPilot's approval-gated Draft PR action.",
};
const publisher = new HttpGitHubDraftPrPublisher(token, [repository]);
const first = await publisher.publish(effectKey, action);
const second = await publisher.publish(effectKey, action);
if (!second.deduplicated || first.remote.id !== second.remote.id) {
  throw new Error("GitHub Draft PR idempotency verification failed.");
}

const report = {
  verified_at: new Date().toISOString(),
  repository,
  effect_key: effectKey,
  first_call_deduplicated: first.deduplicated,
  second_call_deduplicated: second.deduplicated,
  same_remote_pull_request: first.remote.id === second.remote.id,
  pull_request_number: second.remote.number,
  pull_request_url: second.remote.html_url,
  branch: second.remote.branch,
  path: second.remote.path,
};
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(join(root, "artifacts"), { recursive: true });
await writeFile(
  join(root, "artifacts", "github-sandbox-draft-pr.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
