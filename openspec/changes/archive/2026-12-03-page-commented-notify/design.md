# Design
## Context
- `POST /pages/:id/comments` 持久化评论后调用 `emitCommentNotifications`：给合法被 @ 的成员发 `mention`，回复时给楼主发 `comment_reply`；全部经 `safeCreateNotification`，失败只记日志。
- `NOTIFICATION_TYPES` 已含 `page_commented`，从未写入。
- 邮件只对 `EMAIL_NOTIFICATION_TYPES = { mention, comment_reply }` 入队。
- `pages.created_by_id` / `updated_by_id` 都存在；没有「负责人」字段。
## Decisions
### 1. 通知对象：创建人 + 最后修改人
PRD 写的是「页面负责人或最近编辑者」。系统没有负责人字段，用 `created_by_id` 近似负责人，`updated_by_id` 作为最近编辑者，两者都通知（去重）。
- 只选其一的问题：只通知创建人，接手维护的人不知道；只通知最后修改人，改个标题的人就成了唯一接收人，原作者反而收不到。
- 不加「负责人」字段或订阅功能：需要新表与 UI，超出本任务；以后若加，替换接收人计算即可。
### 2. 只对根评论触发
新线程才是「页面被评论」；回复属于线程内对话，已有 `comment_reply` 通知楼主。若回复也通知页面作者，活跃线程会让作者每条回复都收到一次。
### 3. 去重与排除
接收人集合 = {创建人, 最后修改人} − {评论人} − {本条评论合法 @ 的人}，再过滤为**当前仍是该空间成员**的用户。
- 排除被 @ 的人：同一条评论已经给 TA 发了更具体的 `mention`，不再重复。
- 过滤成员：离开空间的人不应再收到该空间的内容摘要（评论正文属于空间数据）。
- 一次查询：`space_members where space_id = ? and user_id in (...)`。
### 4. 内容
- `type: page_commented`
- `title`：`{评论人昵称} 评论了「{页面标题}」`（页面标题过长时截断到 40 字）
- `body`：评论摘要（沿用 `truncateBody`，120 字）
- `payload`：`{ spaceId, pageId, commentId }`，与现有评论通知一致，通知中心与首页按现有逻辑跳转
### 5. 不发邮件
`EMAIL_NOTIFICATION_TYPES` 不加入 `page_commented`。PRD 把该事件标为可选；作者可能拥有很多页面，邮件容易过量。将来按类型的偏好开关上线后再考虑。
### 6. 实现位置
`emitCommentNotifications` 新增参数 `pageOwnerIds: string[]`（路由在根评论时传 `[page.createdById, page.updatedById]`，回复时传 `[]`）与 `pageTitle`。成员过滤放在 `emitCommentNotifications` 内部，保持路由简单；仍逐个调用 `safeCreateNotification`，单个失败不影响其他接收人与评论本身。
## Risks
- 页面很多的作者可能收到较多站内通知；无频控（二期 F-NTF-08）。
- 不会出现指向已删除账号的接收人：`pages.created_by_id` / `updated_by_id` 外键为 `ON DELETE RESTRICT`，仍有页面的用户无法被删除。
## Rollback
回滚代码即可；无迁移。已产生的 `page_commented` 通知保留，可正常查看。
