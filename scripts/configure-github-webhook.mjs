const token = process.env.GITHUB_ADMIN_TOKEN ?? process.env.GITHUB_WRITE_TOKEN;
const repository = process.env.REPOPILOT_REPOSITORY ?? "MeandmySandcastle/repopilot-sandbox";
const baseUrl = (process.env.REPOPILOT_BASE_URL ?? "").replace(/\/$/, "");
const webhookSecret = process.env.REPOPILOT_WEBHOOK_SECRET;

if (!token || !baseUrl || !webhookSecret) {
  throw new Error(
    "Set GITHUB_ADMIN_TOKEN (or GITHUB_WRITE_TOKEN), REPOPILOT_BASE_URL and REPOPILOT_WEBHOOK_SECRET.",
  );
}

const webhookUrl = `${baseUrl}/v1/repositories/${repository}/webhooks/github`;
const headers = {
  accept: "application/vnd.github+json",
  authorization: `Bearer ${token}`,
  "content-type": "application/json",
  "user-agent": "RepoPilot-Staging/1.0",
  "x-github-api-version": "2022-11-28",
};

async function github(path, init = {}) {
  const response = await fetch(`https://api.github.com${path}`, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`GitHub ${response.status}: ${body.message ?? "webhook request failed"}`);
  }
  return body;
}

const hooks = await github(`/repos/${repository}/hooks?per_page=100`);
const existing = hooks.find((hook) => hook.config?.url === webhookUrl);
const payload = {
  name: "web",
  active: true,
  events: ["issues", "issue_comment"],
  config: { url: webhookUrl, content_type: "json", insecure_ssl: "0", secret: webhookSecret },
};
const hook = existing
  ? await github(`/repos/${repository}/hooks/${existing.id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    })
  : await github(`/repos/${repository}/hooks`, {
      method: "POST",
      body: JSON.stringify(payload),
    });

console.log(
  JSON.stringify(
    { repository, webhook_url: webhookUrl, hook_id: hook.id, active: hook.active, events: hook.events },
    null,
    2,
  ),
);
