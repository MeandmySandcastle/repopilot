import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { HttpGitHubCommentPublisher } from "../src/github-publisher.ts";

const token = process.env.GITHUB_WRITE_TOKEN;
const repository = (process.env.GITHUB_WRITE_REPOSITORY ?? "").toLowerCase();
const issueNumber = Number(process.env.GITHUB_WRITE_ISSUE);
if (!token || !repository || !Number.isSafeInteger(issueNumber) || issueNumber <= 0) {
  throw new Error(
    "Set GITHUB_WRITE_TOKEN, GITHUB_WRITE_REPOSITORY and GITHUB_WRITE_ISSUE before running this staging verification.",
  );
}

const effectKey = "github.comment:repopilot-staging:v1";
const action = {
  type: "github.comment",
  repository,
  issueNumber,
  body:
    "RepoPilot staging verification: an approved Outbox action reached the real GitHub write adapter. Re-running this verification reconciles the existing effect instead of creating another comment.",
};
const publisher = new HttpGitHubCommentPublisher(token, [repository]);
const first = await publisher.publish(effectKey, action);
const second = await publisher.publish(effectKey, action);
if (!second.deduplicated || first.remote.id !== second.remote.id) {
  throw new Error("GitHub write idempotency verification failed.");
}

const report = {
  verified_at: new Date().toISOString(),
  repository,
  issue_number: issueNumber,
  effect_key: effectKey,
  first_call_deduplicated: first.deduplicated,
  second_call_deduplicated: second.deduplicated,
  same_remote_comment: first.remote.id === second.remote.id,
  issue_url: `https://github.com/${repository}/issues/${issueNumber}`,
  comment_url: second.remote.html_url,
};
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(join(root, "artifacts"), { recursive: true });
await writeFile(
  join(root, "artifacts", "github-sandbox-write.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
console.log(JSON.stringify(report, null, 2));
