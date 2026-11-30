# 调研与选型记录

调研日期：2026-11-16。

## DeepSeek dsh-superagent

来源：<https://github.com/deepseek-ai/dsh-superagent-prototype>

可借鉴：

- 目标不是制造更多消息，而是减少人的注意力成本。
- 只有明确请求或书面规则才允许触发工作。
- Source、Policy、Ticket、Executor 和人工面板分离。
- 工作期间保持安静，只在结果、阻塞或人工决策时通知。
- 每个 Ticket 使用独立 Session 和工作目录。

不直接采用：

- 仓库明确声明它是研究原型，并非生产就绪产品。
- 它依赖 DeepSeek Harness 的 alpha/RC 组件和较复杂的本地环境。
- V1 不复制其自动代码修改、多个 Worker 和飞书集成。

许可证为 MIT。RepoPilot只借鉴公开架构思想，不复制其产品身份或声称是 DeepSeek 项目。

## Pi SDK

来源：<https://github.com/earendil-works/pi> 和其 SDK 文档。

采用：

- `AgentSession` 的事件流、消息历史、模型状态和 compaction。
- `defineTool` 的结构化工具定义。
- Skills、上下文文件和自定义 ResourceLoader。
- SDK 嵌入方式，而不是把 CLI 当作黑盒子调用。

边界：Pi 默认继承启动进程的文件、网络和凭据权限，本身不是权限沙箱。RepoPilot V1 只注册受控 GitHub 工具，不开放 `bash`、任意文件系统和任意 URL。

## Pi Durable / Cloudflare PiHarness

来源：<https://developers.cloudflare.com/agents/harnesses/pi/>

采用：

- 持久 transcript、steer/follow-up inbox、工具调用、重试和崩溃恢复。
- Durable Object SQLite 作为 Pi session 的持久存储。
- Durable Object 被回收后由生命周期能力唤醒未完成工作。

风险控制：

- 官方文档标明 Pi Durable 是实验 API，小版本可能改变存储格式。
- 所有 Pi 依赖固定在同一个 minor；部署前备份与迁移验证。
- Ticket、审批、Outbox 和幂等记录存放在独立领域表中，不以 transcript 代替业务状态。
- 若 Pi 升级失败，允许回滚应用代码，但会话数据迁移采用只前进策略。

## Cloudflare Agents / Durable Objects

来源：<https://developers.cloudflare.com/agents/>

采用：

- 一个仓库映射为一个 Durable Object Agent 身份。
- SQLite 保存 Ticket 和 Outbox，WebSocket 推送状态，Alarm/Scheduler 唤醒任务。
- Workers 接收 GitHub webhook，RepositoryAgent 串行管理同一仓库的关键状态。

不在 V1 使用 Cloudflare Computer 执行仓库代码。代码执行需要额外沙箱和凭据边界，先用只读 GitHub API 完成可验证闭环。

## 最终决定

RepoPilot不是通用个人助理，也不是重新实现完整 Harness。它是一个有明确来源、状态机、权限和评测的仓库协作 Agent。技术重点是“持久任务 + 策略准入 + 受控工具 + 恢复与外部副作用一致性”。

