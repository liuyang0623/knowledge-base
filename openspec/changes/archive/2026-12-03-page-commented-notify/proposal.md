# Proposal
## Why
有人在页面上发起新评论时，只有被 @ 的人会收到通知（T-92），页面的作者和维护者并不知道自己的页面有了新讨论（F-NTF-E03）。通知类型 `page_commented` 在 T-80 已预留，但从未触发。
## What Changes
- 发表**根评论**后，通知该页面的「创建人」与「最后修改人」（去重），类型 `page_commented`，标题「{评论人} 评论了「{页面标题}」」，正文为评论摘要，深链到该页
- 不通知：评论人自己；本条评论中已经因为 @ 收到通知的人（避免同一条评论收到两条通知）；已不再是该空间成员的人
- 回复不触发本通知（回复已通知楼主，T-92）
- 只发站内通知，不发邮件（可选事件，避免邮件过多）
- 与现有评论通知一样尽力而为：通知失败不影响评论发表
## Non-goals
- 「页面负责人」字段或关注（订阅）页面功能
- 回复、解决/重新打开线程的通知
- 用户按通知类型开关（偏好仍只有站内常开 + 邮件总开关）
- 同一页面短时间内多条评论合并为一条通知（频控在二期 F-NTF-08）
## PRD 覆盖
- **F-NTF-E03** 页面被评论（通知对象按「页面创建人 + 最后修改人」落地）
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `mention-comment-notify`：新增「页面被评论」通知规则
## Impact
- **API**：`lib/notifications.ts` 的 `emitCommentNotifications` 增加一种接收人；`routes/comments.ts` 传入页面创建人/最后修改人
- **数据 / shared / Web**：无改动（类型已存在；通知中心按通用方式展示标题、正文和深链）
- **邮件**：`EMAIL_NOTIFICATION_TYPES` 保持不变
