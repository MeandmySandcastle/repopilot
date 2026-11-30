# GitHub 写入安全边界

RepoPilot 的真实写入只支持 `github.comment`，并且必须先经过结构化草稿、人工审批、action hash 校验和 Transactional Outbox。运行时还需要同时满足以下条件：

1. `GITHUB_WRITE_MODE=http`；
2. 目标仓库完整匹配 `GITHUB_WRITE_REPOSITORIES` 白名单；
3. `GITHUB_WRITE_TOKEN` 对目标仓库具有最小的 Issues write 权限；
4. Outbox 使用同一个稳定 `effect_key` 重试。

Publisher 在评论正文末尾加入不可见标记：

```html
<!-- repopilot-effect:<effect_key> -->
```

每次 POST 前会分页读取已有评论并对账。若已经找到同一标记，则返回现有 comment id 和 URL，不再次写入。这样可以处理“GitHub 已接受评论，但调用方没有收到响应”的不确定窗口。若评论超过安全对账上限，Publisher 会拒绝继续写入。

公开演示固定使用 `GITHUB_WRITE_MODE=fixture`，因此不会触达真实仓库。真实验证只在 `MeandmySandcastle/repopilot-sandbox` 执行，验证脚本会连续调用两次并断言第二次命中已有 comment。

```powershell
$env:GITHUB_WRITE_TOKEN = '<fine-grained sandbox token>'
$env:GITHUB_WRITE_REPOSITORY = 'MeandmySandcastle/repopilot-sandbox'
$env:GITHUB_WRITE_ISSUE = '1'
npm run verify:github-write
```

脚本输出会保存到 `artifacts/github-sandbox-write.json`，文件只记录仓库、Issue、comment URL 和去重结果，不保存 Token。

2026-11-30 的公开验证结果：首次调用 `deduplicated=false`，第二次调用 `deduplicated=true`，两次返回同一个 comment id。可从[沙箱 Issue](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1)和[真实评论](https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1#issuecomment-7282387139)复核。

Draft PR 复用相同的审批、action hash 和 Outbox 约束，并进一步限制为单文件、64 KiB、`repopilot/` 分支和显式仓库白名单。若进程在建分支或提交文件后中断，重试只会在比较结果恰好包含一个获批文件且内容相同时继续创建 PR；否则以 `branch_conflict` 停止。公开证据为[沙箱 Draft PR #2](https://github.com/MeandmySandcastle/repopilot-sandbox/pull/2)。
