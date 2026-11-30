# Live staging runbook

The production demo remains deterministic and isolated from secrets. A separate `staging` Worker is used for real GitHub events and writes.

## Security boundary

- GitHub is the only caller allowed on the webhook route; every body is HMAC-SHA256 verified.
- Accepted senders are explicitly allowlisted.
- All `/v1/repositories/{owner}/{repo}/*` control routes require `Authorization: Bearer <CONTROL_TOKEN>`.
- Read and write tokens can be separate. The write token is restricted to `MeandmySandcastle/repopilot-sandbox`.
- Comments and Draft PRs enter the same approval, action-hash, Transactional Outbox, retry and dead-letter flow.
- Draft PRs are single-file, at most 64 KiB, and can only use a `repopilot/` branch. A retry accepts an existing branch only when its comparison contains exactly the approved file and content.

## Deploy

Authenticate Wrangler, then deploy the isolated environment:

```powershell
npx wrangler login --device
npx wrangler deploy --env staging
```

Generate two independent random values and store secrets without committing them:

```powershell
npx wrangler secret put WEBHOOK_SECRET --env staging
npx wrangler secret put CONTROL_TOKEN --env staging
npx wrangler secret put GITHUB_TOKEN --env staging
npx wrangler secret put GITHUB_WRITE_TOKEN --env staging
```

The checked-in staging configuration uses `MODEL_MODE=local-demo`, live GitHub reads and live writes. Switch the model only after adding `GLM_API_KEY` and setting `MODEL_MODE=glm`; evidence must record which mode produced a run.

## Configure the sandbox webhook

Set process-local variables and run:

```powershell
$env:GITHUB_ADMIN_TOKEN = '<sandbox-scoped token with webhook administration>'
$env:REPOPILOT_BASE_URL = 'https://repopilot-staging.<subdomain>.workers.dev'
$env:REPOPILOT_WEBHOOK_SECRET = '<same WEBHOOK_SECRET stored in Worker>'
npm run staging:configure-webhook
```

The script creates or updates one webhook for `issues` and `issue_comment` events.

## Execute the end-to-end proof

```powershell
$env:GITHUB_WRITE_TOKEN = '<sandbox-scoped write token>'
$env:REPOPILOT_CONTROL_TOKEN = '<same CONTROL_TOKEN stored in Worker>'
$env:REPOPILOT_BASE_URL = 'https://repopilot-staging.<subdomain>.workers.dev'
$env:REPOPILOT_REPOSITORY = 'MeandmySandcastle/repopilot-sandbox'
$env:REPOPILOT_ISSUE = '1'
npm run staging:e2e
```

The resulting `artifacts/live-e2e-latest.json` is valid only when it contains a completed Ticket, approval id, delivered Outbox id, trace id, trigger comment URL and a different published comment URL.

## Evidence levels

1. Unit tests prove validation, state transitions and failure handling.
2. The 36-task held-out run proves live GitHub adapter and evidence-reference behavior across 12 unfamiliar repositories.
3. Publisher proofs show real comment and Draft PR effects with remote reconciliation.
4. The staging report proves the complete webhook-to-write path. It still does not prove production traffic scale or general LLM answer quality.
