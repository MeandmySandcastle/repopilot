# Ticket 状态机

```mermaid
stateDiagram-v2
    [*] --> received
    received --> rejected: 签名/身份/仓库不合法
    received --> ignored: 未mention且无规则
    received --> dry_run: 主动规则仅观察
    received --> queued: 准入通过
    queued --> running: Pi session 被唤醒
    running --> retry_wait: 可恢复错误且仍有尝试次数
    retry_wait --> running: next_retry_at 到期
    retry_wait --> cancelled: 人工取消
    running --> awaiting_approval: 需要GitHub写操作
    awaiting_approval --> running: 批准并注入决定
    awaiting_approval --> cancelled: 拒绝或过期
    running --> blocked: 缺信息/依赖结果不确定
    blocked --> running: 人工补充信息
    running --> completed: 产出可用结果
    running --> failed: 不可恢复错误
    failed --> running: 人工明确重试
```

上图描述 Ticket 状态机允许的流转。评论提案使用单独的 approvals 记录，分析完成后 Ticket 保持 completed，实际发布状态以 outbox 为准。

## 关键规则

- 状态改变必须附带事件、时间、原因和 actor。
- `received -> queued` 只能由服务器端 AdmissionPolicy 决定。
- 模型无权把 Ticket 自行切换为 `approved`。
- `post_comment` 必须同时满足批准记录、Ticket 状态和 effect key。
- `blocked` 与 `failed` 不同：blocked 等待外部条件，failed 表示本轮已结束。
- 客户端等待超时不改变 Ticket 状态；它只停止当前 HTTP 等待。
- 临时错误进入 `retry_wait`，记录 `attempt_count`、`error_code` 和 `next_retry_at`。
- 达到 `max_attempts` 后进入 `blocked/RETRY_EXHAUSTED`，不得无限重试。

