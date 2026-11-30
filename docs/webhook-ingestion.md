# GitHub Webhook可信入口

## 调用链

```text
GitHub原始HTTP请求
-> Worker.handleGitHubWebhook
-> 检查请求体大小
-> verifyGitHubWebhookSignature（原始正文 + Webhook Secret）
-> 读取X-GitHub-Delivery与X-GitHub-Event
-> 按owner/repo路由到RepositoryAgent Durable Object
-> extractWebhookFacts
-> AdmissionPolicy
-> TicketStore.ingest
-> SQLite transactionSync
   -> delivery_id已存在：返回原结果
   -> delivery_id不存在：插入webhook_deliveries
   -> direction=accept：同时插入tickets并关联
-> 首次返回202，重复返回200
```

## 信任边界

- 只有Worker持有Webhook Secret并执行验签。
- 必须对解析JSON之前的原始正文验签，任何空格、编码或内容变化都会改变HMAC。
- Durable Object不能因为外部请求自带“已验签”Header就信任它；外部流量必须先经过Worker路由。
- Issue正文、标题、sender和repository字段只有在密码学验签通过后才会被读取，但仍需经过服务器端准入规则。

## 数据表

### `webhook_deliveries`

`delivery_id`是主键。它代表GitHub的一次投递，也是幂等键。表中保存事件、准入决定、Ticket关联和原始payload。

### `tickets`

`ticket_id`是业务任务主键，`delivery_id`具有唯一约束并引用Delivery。只有准入为`accept`时创建Ticket。

两个写入放在同一个SQLite事务中，避免出现“Delivery记录成功但Ticket没有创建”的半完成状态。主键和唯一约束是最后一道并发防线。

## HTTP结果

| 场景 | 状态码 | 是否创建Ticket |
|---|---:|---:|
| 合法且准入通过的首次投递 | 202 | 是 |
| 同一Delivery ID重复投递 | 200 | 否，返回原Ticket |
| HMAC签名错误 | 401 | 否，不进入DO |
| 缺Delivery/Event Header | 400 | 否 |
| 服务端未配置Secret | 503 | 否 |
| 合法但未mention | 202 | 否，记录`ignore`决定 |

