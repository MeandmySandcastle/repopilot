# RepoPilot 工具追踪与评分

本地 Worker 在一次分析结束时，从 Pi 会话中读取本次用户消息之后、分析开始以来的工具结果和模型用量。GET /v1/repositories/{owner}/{repo}/tickets/{ticketId}/telemetry 返回最近一次分析的 Trace、observations、generation 与 scores。控制接口需要 Bearer Token。追加 ?include_otlp=true 可以查看 OTLP 序列化结果。

## 记录含义

- 每条已持久化的 toolResult 生成一个工具 Span，保留名称、调用 ID、是否失败和 Pi 返回的耗时，不复制文件正文和调用参数。缺少耗时时 metadata 中为 null。生成节点覆盖整个分析回合。尚未产生结果的调用、异常退出前丢失的事件或已从会话移除的内容无法恢复。
- generation 汇总多轮请求的输入、输出、缓存读取、缓存写入和总 Token。推理 Token 已计入输出。费用单位为美元，provider 表示供应商上报，catalog 表示目录估计，mixed 表示混合。缺价时整轮费用为 null。模拟模型不计费也不填造用量。
- schema_valid 记录输出是否通过结构校验。有效草稿再计算 evidence_present，只检查是否有引用。缺证据时留空可能正是正确行为，不能把这两个数字当成答案正确率。
- OTLP 成功响应后，逐项向 /api/public/scores 发送 NUMERIC 分数。相同 Trace 与指标复用评分 ID。重复执行导出会跳过已受理的评分。没有自动重试队列。导出超时、部分拒绝或评分失败时标记 degraded，本地结果仍可读取。网络等待共用超时预算。
- accepted 表示评分接口受理。只有从真实 Langfuse 读回同一 Trace 的工具 Span 与分数，才能确认后台可见。

## 验证

使用 Node 24，先运行 npm ci。以下命令在本地启动临时 Worker，提交签名的合成 GitHub 事件，使用模拟 GitHub 工具和回环接收器，不需要凭据。

    npm run verify:telemetry

在进程环境中提供 GLM_API_KEY 后，可加 --glm 调用真实模型，消耗模型额度。模型若返回无效草稿，脚本会记录评分并以非零状态结束。

    npm run verify:telemetry -- --glm

验证远端前在本地进程环境中配置 LANGFUSE_BASE_URL、LANGFUSE_PUBLIC_KEY、LANGFUSE_SECRET_KEY。地址使用项目所在区域的服务根地址。不要把密钥写进代码或报告。以下命令会向该项目写入一条合成任务的 Trace 和评分并轮询读回。默认使用模拟模型，添加 --glm 可切换真实模型。

    npm run verify:telemetry -- --remote

核对 evals/results/agent/telemetry-*.json 的 target 和 readBack。仅 target 为 langfuse 且 readBack 为 true 的记录表示远端验证成功。若服务索引延迟超过轮询窗口，请按 traceId 在对应项目核对。

## 两次真实模型记录

[查看脱敏结果](../artifacts/telemetry-loopback.json)。两次输入措辞不同，均使用模拟 GitHub 与本机接收器，不能用来比较提示词优劣。

| 结果 | 模型调用 | 工具结果 | 总 Token | 目录估算 USD | 评分 |
|---|---:|---:|---:|---:|---|
| 输出结构失败，HTTP 502 | 3 | 4 | 3978 | 0.00086235 | schema_valid = 0 |
| 任务完成，HTTP 200 | 3 | 5，其中一次读取失败 | 4203 | 0.00079836 | schema_valid = 1，evidence_present = 1 |

第二次的输入 2606、输出 765、缓存读取 832 合计 4203。后台回读尚未验证。两个本地接收结果的 readBack 均为 false。
