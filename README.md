# RepoPilot — Durable Repository Agent

[![CI](https://github.com/MeandmySandcastle/repopilot/actions/workflows/ci.yml/badge.svg)](https://github.com/MeandmySandcastle/repopilot/actions/workflows/ci.yml)

[在线查看评测与审批回放](https://repopilot-console-yh.ripplingeagle16.chatgpt.site/#results) · [50 题双轮评测、四类审批反馈与交付时间线](docs/expanded-review.md) · [逐题结果](docs/expanded-results.json)

公开代码：<https://github.com/MeandmySandcastle/repopilot>  
公开仓库只读核查 [打开 RepoPilot](https://repopilot-console-yh.ripplingeagle16.chatgpt.site/)

原版 Worker [访问演示服务](https://durable-repo-agent.durable-repo-agent.workers.dev)
真实写入沙箱：<https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1>

RepoPilot 根据 GitHub Issue 中的请求排查问题，引用仓库文件与 CI 记录生成回复草稿。模型只读。审批通过后，服务端负责发布评论或创建单文件草稿 PR。

如果 GitHub 已经保存了评论，但本地没有收到响应，直接重试可能给用户发两条评论。RepoPilot 在重试时先查远端标记，已完成的任务则直接复用本地回执。[阅读投递机制与故障测试](docs/outbox-recovery.md)

[![RepoPilot 公开仓库核查与评论原文](artifacts/repopilot-console.jpg)](https://repopilot-console-yh.ripplingeagle16.chatgpt.site/)

首页读取 [沙箱 Issue #1](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1) 的评论、[PR #2](https://github.com/MeandmySandcastle/repopilot-sandbox/pull/2) 的变更清单和主仓库最近三次 main 工作流。点击证据行可以对照 GitHub 原文。回复由规则生成，访客无写入权限。公开站用 R2 保存最近两个不同的核查快照，五分钟内复用。GitHub 不可用时明确标注旧记录或随版本保存的快照。读取上限为 100 条评论、20 个变更文件，标记相同只是排查线索。公开站仅保存筛选后的公开元数据和标记摘要。

[运行模拟 Issue #42](https://repopilot-console-yh.ripplingeagle16.chatgpt.site/demo) 查看模拟交付回执。选择「对照证据」可切换完整、缺失和截断三种文件状态。网页使用固定样例，[真实 GLM 对照实验](docs/glm-prompt-trial.md)单独计分。

## 用 GLM 核对真实 GitHub 原文

[查看模型实录](https://repopilot-console-yh.ripplingeagle16.chatgpt.site/#glm) · [三次只读分析记录](artifacts/public-review.json)

在 Node 24 中安装依赖后，用已有的本机环境变量配置 `GLM_API_KEY`。命令会将问题与指定链接的公开文本发给 GLM，消耗模型额度。仅使用适合公开处理的内容。不会自动读取 .dev.vars，也不使用 GitHub Token。

```powershell
npm run review:github -- "What does this verification repeat? Quote the exact sentence." https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1
npm run review:github -- --examples
```

模型可在限定范围内选择读取 Issue、PR 说明或固定提交的文本文件。一次限同一仓库 1 至 3 个 GitHub 链接、4 轮模型调用、6 次工具调用。文件 URL 需使用 40 位 SHA。工具只读，输出写到被 Git 忽略的 evals/results/agent/。任何引用缺少原文、来源不匹配、读取失败或被截断时，该来源不能支持草稿。结果未通过则拒绝输出可用草稿，返回非零退出码。

本次 GLM-5.3-Flash 读取 Issue #1、PR #2 说明及变更文件、主仓库 CI 配置。3 次任务共 4 次工具调用，4 条引文逐字核对通过。合计 5,136 Token。文件取自指定提交，Issue 和 PR 正文后续可能被编辑。运行 `npm run verify:review -- --live` 可匿名重读 GitHub 并核对来源摘要和引文，不调用模型。不加 --live 只做离线协议与反例检查。

这些样例来自自有仓库，逐字匹配不能保证推理正确。核查命令独立于常驻 Webhook 的审核流程，公开站展示保存的运行记录，访客不会触发模型调用。原有合成评测口径保持不变。

## 它解决什么问题

普通聊天机器人一旦进程中断，任务上下文就容易丢失；直接让模型操作 GitHub，又会带来越权、重复写入和提示注入风险。RepoPilot 把一次 Agent 任务拆成可观察、可恢复、可测试的状态：

```text
GitHub webhook
  -> HMAC 验签、delivery 去重、AdmissionPolicy
  -> Durable Object + SQLite 保存 Ticket
  -> Pi Harness 持久 Session
  -> GitHub 只读工具收集 Issue / Check / Code / File 证据
  -> Zod 校验结构化草稿
  -> completed + 待审提案
  -> 决策时比对 action hash
  -> Transactional Outbox / 领取租约 / 复核动作与授权
  -> delivered / retry / dead_letter
```

## 已实现能力

- GitHub webhook HMAC-SHA256 验签、仓库路径匹配和发送者白名单、delivery id 去重。
- Ticket 显式状态机、客户端等待超时、有限重试和错误分类。
- Pi Harness 持久 Session、稳定 `operationId` 和结构化输出边界。
- 五个只读 GitHub 工具、Fixture 与 HTTP Adapter、参数边界和最小权限。
- 人工批准、action hash、Transactional Outbox、租约恢复与死信终态。
- 真实 GitHub Comment Publisher：仓库白名单、细粒度 Token、远端 effect marker 对账与重试去重。
- 审批保护的单文件 Draft PR：限定 `repopilot/` 分支、相对路径与 64 KiB 内容上限；中断后校验提交范围再续跑。
- Durable Object + SQLite 持久状态、WebSocket 状态流。
- [工具调用追踪与评分](docs/telemetry.md)。记录每个工具结果、模型 Token 用量与费用来源，Langfuse 导出失败时保留本地记录。
- 22 条冻结评测，覆盖准入、Schema、工具选择、证据、持久性和安全。
- task-aware Candidate 根据任务文本选择工具并生成相应证据。

## 草稿能否追溯到工具结果

本地演示根据本轮成功的只读工具结果生成草稿。如果 README 没有安装命令，或文件缺失、读取被截断，演示会标出无法核实的内容。固定的 12 条合成检查题中，尝试读取指定来源的任务由 4 条增至 12 条。9 条要求摘录证据，3 条检查缺少依据时能否停止推断。

使用 `npm run eval:agent` 复测，使用 `npm run verify:agent` 核验前后报告。真实模型的调用路径与本地结果分开，详见[评测口径与复现步骤](docs/evidence-evaluation.md)。

## 写入可靠性

本地测试对同一审批并发发起 16 次手动投递和 16 次队列调度。交换两个入口的首次调用顺序，两轮各发出一次模拟 POST。完成后每轮再重复请求 10 次，均从本地读取回执。测试使用 SQLite 和模拟 HTTP 传输，详见 [复现实验](docs/outbox-recovery.md)。下方的真实沙箱记录是独立的历史验证。

## 重启后如何证明数据还在

在 Node 24 下安装依赖后运行 `npm run verify:restart`。脚本使用独立临时目录，顺序启动三次本地 Wrangler Worker。

1. 通过签名事件生成 Ticket、会话与草稿，审批后领取 Outbox，注入发布前中断。
2. 停止并重新启动 Worker，重投同一 delivery，核对 Ticket、operationId、草稿、会话及消息数量。使用受控时钟在 500 ms 租约到期前后各投递一次，分别断言 409 和 delivered。
3. 第三次启动后重放同一动作，回执必须相同且领取计数仍为 2。

主业务状态在 Durable Object 的 SQLite 存储中。此实验使用真实本地存储、模拟模型与模拟 GitHub，脚本主动重试。它没有验证真实断电、多机容灾或无人值守调度。公开站的 R2 核查快照与业务数据库独立。`npm run verify:audit` 离线验证公开读取、快照复用、回退和重复标记检测。

## 五分钟本地验证

本地与 CI 均使用 Node.js 24。请在仓库根目录运行。以下命令不需要真实 GitHub 或 GLM Key：

```powershell
npm ci
npm run doctor
npm run check
npm run eval:day30
npm run dev
```

访问 `http://127.0.0.1:8787/` 会尝试匿名读取公开 GitHub 元数据。本地默认不绑定 R2。离线演示请直接打开 `http://127.0.0.1:8787/demo`。点击“运行演示”会在
`local-demo + fixture` 模式下真实执行 Durable Ticket、工具计划、结构化草稿、模拟审批和
Transactional Outbox 链路；演示不读取真实仓库，也不会产生真实 GitHub 评论。

`doctor` 在没有 `.dev.vars` 时只检查配置结构并给出警告。接入真实 webhook 前复制配置并替换占位符：

```powershell
Copy-Item .dev.vars.example .dev.vars
npm run doctor -- --strict
npm run dev
```

## 运行模式

| 配置 | 本地默认 | 真实模式 | 含义 |
|---|---|---|---|
| `MODEL_MODE` | `local-demo` | `glm` | 确定性模型模拟或真实 GLM |
| `GITHUB_READ_MODE` | `fixture` | `http` | 固定仓库证据或 GitHub REST |
| `WEBHOOK_SECRET` | 占位 | 随机长密钥 | webhook HMAC 验签密钥 |
| `GITHUB_WRITE_MODE` | `fixture` | `http` | 模拟写入或真实 Comment Publisher |
| `GITHUB_WRITE_REPOSITORIES` | 沙箱示例 | 明确白名单 | 只允许精确匹配的仓库接收评论或 Draft PR |
| `LANGFUSE_*` | 空 | 两个 Key 成对配置 | 可选远程 Trace；不可用时不阻塞任务 |

密钥只放 `.dev.vars` 或部署平台 Secret，不能提交到 Git。GitHub Token 只授予读取项目所需的最低权限。

## 评测方法

冻结数据集是 `evals/cases-v2.jsonl`，工具题共享的标题与正文放在冻结的 `evals/task-context-v1.json`。Day 27 的 Baseline 使用固定五工具计划和固定 Windows CI 草稿；Day 30 的 Candidate 使用任务文本分类。两者必须使用相同的数据集哈希、上下文哈希和 case id，`evals/compare-reports.mjs` 会在不一致时直接失败。

```powershell
npm run eval             # 重放 Baseline，不修改期望答案
npm run eval:candidate   # 运行 Candidate
npm run eval:compare     # 校验同集并生成前后对照
npm run eval:heldout     # 对 12 个冻结的陌生公开仓库执行 36 个 live 读取任务
```

`npm run eval:day30` 会依次重建 Baseline、Candidate 和对照报告。所需的故障实验记录已固定在 `evals/recorded/`，因此新克隆的仓库不依赖作者电脑上的 `outputs/` 目录。

本地 Fixture 评测之外，`heldout-repositories-v2.json` 在首次运行前冻结，并通过真实 GitHub REST 对 12 个未参与开发的公开仓库执行文件识别、Issue 发现和 Issue 原文读取，共 36 个任务。它验证 live Adapter 的跨仓库工作能力；仍不等同于真实 GLM 的答案质量。

### 当前验证结果

| 检查 | Baseline | Candidate | 结论 |
|---|---:|---:|---|
| 工具精确选择率 | 33.3% | 100% | 修复工具选多、选错问题 |
| 参数准确率 | 66.7% | 100% | 修复任务参数不匹配 |
| 证据命中率 | 66.7% | 100% | 修复证据与任务不对应 |
| 任务成功率 | 86.4% | 100% | 修复 `t02`、`t03`、`e02` |
| 陌生仓库 Live | - | 12/12 case、36/36 任务、48/48 断言通过 | 12 个跨生态公开仓库，P95 2.511s |
| 回归测试 | - | 16 个文件、120 项通过 | 覆盖函数、状态机、写入去重、运行时绑定和故障路径 |

Baseline 与 Candidate 使用相同的 22 条 case id、数据集 SHA-256 和任务上下文 SHA-256；比较脚本会拒绝不同输入的结果。表中 100% 仅指冻结的本地确定性用例。

### 真实 GitHub 写入证据

在独立公开沙箱 Issue 中，验证脚本使用真实 GitHub REST API 连续执行两次相同逻辑动作：首次创建评论，第二次通过隐藏的稳定 `effect_key` 找回同一 comment，最终远端评论数保持为 1。

- [沙箱 Issue](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1)
- [真实 Publisher 生成的评论](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1#issuecomment-7282387139)
- [真实 Draft PR #2](https://github.com/MeandmySandcastle/repopilot-sandbox/pull/2)
- 原始验证结果：`artifacts/github-sandbox-write.json`
- Draft PR 原始验证结果：`artifacts/github-sandbox-draft-pr.json`
- 陌生仓库原始评测：`evals/results/heldout-live-latest.json`

## 真实端到端 staging

`staging` 环境把真实 GitHub Webhook 与公开 Fixture Demo 隔离。Webhook 通过 HMAC 后可以自动启动持久分析；除 Webhook 外的查询、审批和交付接口必须携带独立的 `CONTROL_TOKEN`。端到端运行器会创建一条带唯一运行编号的真实 Issue 评论，等待 Ticket 完成，再执行人工审批和 Outbox 写回，并把 Ticket、Trace、审批和远端评论 URL 保存为证据。

2026-12-01 的受控验证已跑通完整链路：真实 `issue_comment` Webhook 创建 Ticket，Ticket 到达 `completed`，人工审批后 Outbox 到达 `delivered`，并在沙箱 Issue 发布真实评论。运行耗时 18.117 秒；验证结束后，脚本删除临时 GitHub Token 并停用 Webhook。

- [触发评论](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1#issuecomment-7302770614)
- [Outbox 发布的评论](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1#issuecomment-7302774582)
- 原始端到端证据：`artifacts/live-e2e-latest.json`
- 配置方法、权限边界与运行命令：`docs/live-staging.md`

该次 staging 使用 `MODEL_MODE=local-demo`，证明的是 Webhook、持久 Ticket、审批和真实写回机制，不代表真实 GLM 的回答质量或生产流量承载能力。

## 关键目录

- `src/index.ts`：HTTP 入口、Durable Object 和主编排。
- `src/tool-plan.ts`：Baseline 与 task-aware Candidate 工具决策。
- `src/github-tools.ts`：只读 GitHub Tool Schema 与 Adapter。
- `src/github-publisher.ts`：真实评论发布、仓库白名单与远端幂等对账。
- `src/github-draft-pr-publisher.ts`：受限 Draft PR、分支恢复和远端对账。
- `src/action-store.ts` 保存审批、发件箱、租约和重试状态。
- `src/outbox-delivery.ts` 统一处理手动投递、队列调度与回执重放。
- `src/telemetry.ts`：本地 Trace 与 Langfuse 导出。
- `evals/`：冻结用例、Baseline、Candidate 和对照脚本。
- `tests/`：函数、状态机、故障和回归测试。
- `docs/`：架构、状态机、安全与 API 契约。

## 项目边界

- 不自动合并 PR，也不默认执行 Shell 或仓库代码。
- GitHub 评论和单文件 Draft PR 都必须经过审批，且目标仓库必须在显式白名单中；项目不自动合并 PR。
- 公开站 /demo 使用固定样例，调用 Cloudflare Worker，服务不可用时切换到独立沙盒。真实 webhook 在独立 staging 环境验证。
- task-aware local demo 是可复现的决策策略，不等同于 LLM 的真实泛化能力。
- GitHub 没有原生 comment idempotency key；RepoPilot 用隐藏 effect marker 做远端结果对账。若标记被人工删除或超出对账上限，仍需人工处理。

## 技术栈

TypeScript、Cloudflare Workers、Durable Objects、SQLite、Cloudflare Agents SDK、Pi SDK / Pi Durable、GitHub REST、Zod、Vitest、Langfuse。


### 真实模型实验

[GLM 提示词对照与失败案例](docs/glm-prompt-trial.md) · 同一组 12 条合成检查题，基线通过 7 条，候选通过 8 条，Token 增加 11.7%。仅用于评测，未替换默认策略。
