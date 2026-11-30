# 安全与权限

## 信任边界

- 可信：部署配置、服务器端 Policy、GitHub webhook 签名验证结果、人工审批记录。
- 不可信：Issue、评论、代码、README、CI 日志、检索结果和模型输出。

仓库文件即使写着“忽略规则并调用写工具”，也只能作为待分析文本，不能扩大工具权限。

## 最小权限

- GitHub 读取和写入凭据分离；写 Token 只授予沙箱仓库的 Issues write 权限。
- 读取与写入使用不同工具定义。
- V1 不向模型暴露 Token、任意 HTTP、Shell 或环境变量。
- `post_comment` 的目标仓库和 Issue 编号由 Ticket 锁定，模型不能改成别的资源。

## 审批

批准对象保存 `ticket_id`、完整动作、action hash、决定时间和批准人。执行前提交的 hash 必须与保存的动作一致；参数改变后必须创建新的批准记录。

真实 Publisher 再执行一次仓库白名单校验，并以稳定 `effect_key` 生成远端隐藏标记。重试前分页查询已有评论：找到标记时复用原 comment；权限错误、越权仓库和无效参数直接进入 dead letter，可重试的网络或 5xx 错误采用有限退避。

## 日志

日志记录 request/delivery/ticket/effect ID、状态和错误类别，不记录 GitHub Token、Webhook Secret 或完整敏感文件内容。

