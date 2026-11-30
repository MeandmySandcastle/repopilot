# 陌生仓库 Live 评测

`evals/heldout-repositories-v1.json` 在首次运行前冻结，包含四个没有参与 RepoPilot Fixture 开发或策略调参的公开仓库：Flask、FastAPI、Model Context Protocol TypeScript SDK 和 Langfuse。

每个 case 使用真实 `HttpGitHubReadClient` 完成三类动作：

1. 从固定 ref 读取 README，并验证文件引用和预先固定的关键词；
2. 获取最近更新的 open issues，保留真实 URL 作为证据；
3. 读取其中一个 Issue 详情，并验证列表编号与详情编号一致。

```powershell
npm run eval:heldout
```

结果写入 `evals/results/heldout-live-latest.json`，其中包含数据集 SHA-256、每项断言、证据 URL、延迟和错误。这个评测验证 live Adapter 能在未参与开发的仓库中取得可追溯证据；它不衡量 LLM 答案质量，也不验证写入安全性。
