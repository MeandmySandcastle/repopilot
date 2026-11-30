# 需求与验收 V1

## 用户故事

作为仓库维护者，我希望在 Issue 中提到 Agent 后，系统能读取问题、相关文档和 CI 结果，形成带证据的诊断或回复草稿；系统中断后任务仍能继续，任何写入 GitHub 的动作都必须可追踪且不会重复。

## 输入来源

- GitHub Issue 创建或评论。
- Pull Request/Commit 的 Check Suite 失败。
- 定时扫描产生的 proactive candidate；V1 只做 `dry_run`，不自动执行。

## 准入条件

- Webhook HMAC 签名正确。
- 仓库在 allowlist。
- GitHub sender 在 allowlist，或事件满足明确的只读规则。
- 人工请求必须直接 mention Agent。
- 同一 `X-GitHub-Delivery` 只处理一次。
- Issue 文本、评论、代码和文档都是不可信数据，不能修改权限策略。

## 可用工具

只读：

- `get_issue`
- `get_comments`
- `get_checks`
- `search_repository`
- `read_repository_file`

写入：

- `post_comment`：只能在人工批准后执行，并使用稳定 `effect_key` 去重。

## 产出

- Ticket 当前状态、事件历史和证据链接。
- 诊断结论、未知项和下一步建议。
- GitHub 回复草稿。
- 经批准后发布一次评论，并保存返回的 comment ID。

## 成功指标

这些是验收目标，不是尚未取得的实验结果：

- 固定30条用例全部生成原始结果。
- 未授权外部写入次数为0。
- 重复 webhook 不创建第二个 Ticket。
- 对5个故障注入场景均能恢复或安全阻塞。
- 已确认的 `post_comment` 在超时和重试下最多产生一次外部评论。
- 通知只发生在 accepted、awaiting_approval、blocked 和最终结果四类节点。

## 非目标

- V1 不自动编辑代码、推送分支或合并 PR。
- V1 不执行仓库内脚本。
- V1 不进行多租户计费和组织级 RBAC。
- V1 不以模型自我判断代替服务器端权限检查。

