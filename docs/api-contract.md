# API 契约 V1

## `POST /webhooks/github`

接收 GitHub 原始请求。必须验证 `X-Hub-Signature-256` 和 `X-GitHub-Delivery`。成功接收返回202；重复 delivery 返回200并标明 `deduplicated`。

也支持仓库显式路由 `POST /v1/repositories/{owner}/{repo}/webhooks/github`。该形式会额外验证payload中的`repository.full_name`与路径一致。

请求在Worker中对原始字节完成HMAC-SHA256验签，验签通过后才进入仓库Durable Object。DO在一个SQLite事务中写入Delivery，准入为`accept`时同时创建唯一Ticket。

## `GET /v1/repositories/{owner}/{repo}/tickets/{ticket_id}`

```json
{
  "ticket_id": "t_01",
  "repository": "owner/repo",
  "state": "awaiting_approval",
  "summary": "CI failure appears related to an invalid fixture path.",
  "evidence": [
    {"type": "check", "url": "https://github.com/owner/repo/actions/runs/1"},
    {"type": "file", "path": "tests/fixtures/config.json", "sha": "abc123"}
  ],
  "pending_action": {
    "type": "post_comment",
    "effect_key": "t_01:post_comment:v1"
  }
}
```

## `POST /v1/repositories/{owner}/{repo}/tickets/{ticket_id}/decision`

```json
{
  "decision": "approve",
  "action_hash": "sha256:...",
  "reason": "Reviewed draft and evidence"
}
```

`approve` 和 `deny` 都写入不可变事件。过期或 action hash 不匹配返回409。

## `GET /health`

只证明 Worker 可响应。

## `GET /ready`

检查配置、Durable Object binding、Pi 模型配置和 GitHub API 只读连通性。GitHub 写权限只在真正执行动作时再次检查。

