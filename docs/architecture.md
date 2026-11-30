# 架构

```mermaid
flowchart LR
    GH[GitHub Webhook] --> W[Cloudflare Worker]
    W --> V[HMAC + Delivery Dedup]
    V --> A[RepositoryAgent Durable Object]
    A --> P[AdmissionPolicy]
    P -->|accept| T[(Ticket + Event Log)]
    P -->|ignore/reject/dry_run| T
    T --> H[PiHarness / Pi Durable]
    H --> M[Model]
    H --> R[Read-only GitHub Tools]
    H --> G[Write Tool Gateway]
    G -->|approval required| AP[Human Approval]
    AP --> O[(Outbox + Effect Key)]
    O --> API[GitHub REST API]
    A --> WS[Status API / WebSocket]
    A -. logs metrics traces .-> OBS[Cloudflare Observability]
```

## 两种状态必须分开

### 领域状态

Ticket、权限决定、审批、Outbox、GitHub delivery ID 和外部 comment ID。这些状态决定业务是否能继续以及外部动作是否已经发生。

### Agent 运行状态

Pi transcript、模型消息、工具调用、compaction 和 follow-up inbox。这些状态帮助模型继续工作，但不能代替领域状态。

分开的原因是 Pi Durable 仍处于实验阶段。即使更换 Harness，Ticket 和外部副作用记录仍然有效。

## 一致性边界

Cloudflare SQLite 事务只能保证 Durable Object 内部状态，不能与 GitHub API 形成跨系统原子事务。因此写操作采用 Transactional Outbox 思路：

1. 事务内写入 `effect_key` 和 pending Outbox。
2. 事务外调用 GitHub。
3. 保存 GitHub comment ID 并标记 delivered。
4. 如果调用结果不确定，先查询/对账，不盲目重试写操作。

