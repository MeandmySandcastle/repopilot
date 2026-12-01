import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const githubToken = process.env.GITHUB_WRITE_TOKEN;
const controlToken = process.env.REPOPILOT_CONTROL_TOKEN;
const repository = process.env.REPOPILOT_REPOSITORY ?? "MeandmySandcastle/repopilot-sandbox";
const issueNumber = Number(process.env.REPOPILOT_ISSUE ?? "1");
const baseUrl = (process.env.REPOPILOT_BASE_URL ?? "").replace(/\/$/, "");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!githubToken || !controlToken || !baseUrl || !Number.isSafeInteger(issueNumber)) {
  throw new Error(
    "Set GITHUB_WRITE_TOKEN, REPOPILOT_CONTROL_TOKEN and REPOPILOT_BASE_URL; optionally set REPOPILOT_REPOSITORY and REPOPILOT_ISSUE.",
  );
}

const runId = `live-${new Date().toISOString().replace(/[-:.TZ]/g, "")}`;
const startedAt = Date.now();
const repositoryApi = `${baseUrl}/v1/repositories/${repository}`;

async function request(url, init = {}, kind = "RepoPilot") {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${kind} ${response.status}: ${body.error ?? body.message ?? "request failed"}`);
  }
  return body;
}

function repopilot(path, init = {}) {
  if (process.env.REPOPILOT_HTTP_TRANSPORT === "powershell") {
    const output = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        join(root, "scripts", "invoke-repopilot.ps1"),
      ],
      {
        cwd: root,
        input: init.body ?? "",
        encoding: "utf8",
        env: {
          ...process.env,
          REPOPILOT_CONTROL_TOKEN: controlToken,
          REPOPILOT_REQUEST_URL: `${repositoryApi}${path}`,
          REPOPILOT_REQUEST_METHOD: init.method ?? "GET",
        },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    return Promise.resolve(JSON.parse(output));
  }
  return request(
    `${repositoryApi}${path}`,
    {
      ...init,
      headers: {
        authorization: `Bearer ${controlToken}`,
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
    },
    "RepoPilot",
  );
}

function github(path, init = {}) {
  return request(
    `https://api.github.com${path}`,
    {
      ...init,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${githubToken}`,
        "content-type": "application/json",
        "user-agent": "RepoPilot-Staging/1.0",
        "x-github-api-version": "2022-11-28",
      },
    },
    "GitHub",
  );
}

async function poll(description, action, predicate, timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  let latest;
  let lastError;
  while (Date.now() < deadline) {
    try {
      latest = await action();
      lastError = undefined;
      if (predicate(latest)) return latest;
    } catch (error) {
      // Polling reads are safe to repeat. Treat transient DNS/connectivity failures
      // as an unavailable observation rather than terminating a durable workflow.
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error(
    `${description} timed out; latest=${JSON.stringify(latest)}; last_error=${lastError ?? "none"}`,
  );
}

const trigger = await github(`/repos/${repository}/issues/${issueNumber}/comments`, {
  method: "POST",
  body: JSON.stringify({
    body: `@repopilot ${runId}: investigate the Windows CI cache path failure and cite repository evidence before replying.`,
  }),
});

const ticket = await poll(
  "webhook ingestion",
  async () => {
    const response = await repopilot("/tickets");
    return response.tickets.find(
      (candidate) =>
        candidate.subject_number === issueNumber &&
        Date.parse(candidate.created_at) >= startedAt - 10_000,
    );
  },
  (candidate) => Boolean(candidate),
);

const completedTicket = await poll(
  "durable analysis",
  () => repopilot(`/tickets/${ticket.ticket_id}`),
  (candidate) => ["completed", "failed", "blocked"].includes(candidate.state),
);
if (completedTicket.state !== "completed") {
  throw new Error(`analysis ended in ${completedTicket.state}: ${completedTicket.last_error ?? "unknown"}`);
}

const proposal = await repopilot(`/tickets/${ticket.ticket_id}/comment-proposal`, { method: "POST" });
const decision = await repopilot(`/approvals/${proposal.approval.approval_id}/decision`, {
  method: "POST",
  body: JSON.stringify({
    decision: "approve",
    actor: "staging-human-reviewer",
    actionHash: proposal.actionHash,
  }),
});
const delivery = await repopilot(`/outbox/${decision.outbox.outbox_id}/deliver`, { method: "POST" });
const [events, telemetry] = await Promise.all([
  repopilot(`/tickets/${ticket.ticket_id}/events`),
  repopilot(`/tickets/${ticket.ticket_id}/telemetry`),
]);

const report = {
  schema_version: 1,
  verified_at: new Date().toISOString(),
  run_id: runId,
  repository,
  issue_number: issueNumber,
  trigger_comment_url: trigger.html_url,
  ticket_id: ticket.ticket_id,
  ticket_state: completedTicket.state,
  operation_id: completedTicket.operation_id,
  approval_id: proposal.approval.approval_id,
  outbox_id: decision.outbox.outbox_id,
  outbox_status: delivery.outbox.status,
  published_comment_url: delivery.publisher.remote.html_url,
  publisher_deduplicated: delivery.publisher.deduplicated,
  trace_id: telemetry.trace?.trace_id ?? null,
  event_types: events.events.map((event) => event.event_type),
  elapsed_ms: Date.now() - startedAt,
  evidence_scope:
    "A real GitHub issue_comment webhook triggered durable analysis, human approval, Transactional Outbox delivery, and a real GitHub comment.",
};
await mkdir(join(root, "artifacts"), { recursive: true });
await writeFile(join(root, "artifacts", "live-e2e-latest.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
