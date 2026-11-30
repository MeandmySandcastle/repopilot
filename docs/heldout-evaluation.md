# 陌生仓库 Live 评测

`evals/heldout-repositories-v2.json` 在运行前冻结，包含 12 个没有参与 RepoPilot Fixture 开发或策略调参的公开仓库，覆盖 Python Web、TypeScript、Agent 工具链、可观测性、Cloudflare Workers 和包管理器等生态。

每个仓库固定贡献三个任务：读取指定文件并验证身份、发现一个开放 Issue、读取该 Issue 原文。总计 36 个任务和 48 项断言；请求提前失败时，尚未执行的任务会明确计为失败，避免出现 Case 失败而 Task 指标仍为 100% 的情况。

每个 case 使用真实 `HttpGitHubReadClient` 完成三类动作：

1. 从固定 ref 读取 README，并验证文件引用和预先固定的关键词；
2. 获取最近更新的 open issues，保留真实 URL 作为证据；
3. 读取其中一个 Issue 详情，并验证列表编号与详情编号一致。

```powershell
npm run eval:heldout
```

结果写入 `evals/results/heldout-live-latest.json`，其中包含数据集 SHA-256、任务结果、每项断言、证据 URL、延迟和错误。当前结果为 12/12 Case、36/36 Task、48/48 Assertion 通过，P95 为 2.511 秒。这个评测验证 live Adapter 能在未参与开发的仓库中取得可追溯证据；它不衡量 LLM 答案质量，也不验证写入安全性。
