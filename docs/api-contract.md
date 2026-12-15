# API 契约 V1

## `POST /webhooks/github`

接收 GitHub 原始请求。必须验证 `X-Hub-Signature-256` 和 `X-GitHub-Delivery`。成功接收返回202；重复 delivery 返回200并标明 `deduplicated`。

也支持仓库显式路由 `POST /v1/repositories/{owner}/{repo}/webhooks/github`。该形式会额外验证payload中的`repository.full_name`与路径一致。

请求在Worker中对原始字节完成HMAC-SHA256验签，验签通过后才进入仓库Durable Object。DO在一个SQLite事务中写入Delivery，准入为`accept`时同时创建唯一Ticket。

## 控制接口

下表路径均以 `/v1/repositories/{owner}/{repo}` 为前缀。控制请求使用 Bearer 令牌，审批请求的 actor 字段用于记录操作人。

| 请求 | 行为 |
|---|---|
| GET `/tickets/{ticket_id}` | 查看任务当前状态 |
| POST `/tickets/{ticket_id}/comment-proposal` | 从已完成的回复草稿创建提案，返回 approval 和 actionHash |
| POST `/approvals/{approval_id}/decision` | 传入下方 JSON。通过时在同一事务中创建 outbox |
| GET `/outbox/{outbox_id}` | 核对状态、尝试次数与远端回执 |
| POST `/outbox/{outbox_id}/deliver` | 定向领取，已完成时返回已有回执与 replayed=true |
| POST `/outbox/dispatch` | 领取最早可执行的记录，没有候选时返回 status=idle |

```json
{
  "decision": "approve",
  "actor": "reviewer",
  "actionHash": "<提案返回的 64 位十六进制摘要>"
}
```

拒绝时 decision 使用 deny。摘要不匹配返回 409。定向领取遇到有效租约、尚未到期的退避或死信也返回 409。发布失败后应核对状态、retryable 与 next_attempt_at。租约模拟参数 now_ms、lease_ms、simulate 仅用于本地 fixture 测试，真实写入模式返回 400。

## `GET /health`

仅检查 Worker 响应能力。详见[故障恢复](outbox-recovery.md)。
