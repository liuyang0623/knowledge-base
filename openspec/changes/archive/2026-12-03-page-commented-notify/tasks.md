## 1. 实现
- [x] 1.1 `lib/notifications.ts`：`emitCommentNotifications` 增加 `pageOwnerIds`、`pageTitle`；`resolvePageOwnerRecipients` 计算接收人（去重、排除评论人与本条 @ 的人、过滤当前成员，查询失败按空集），逐个 `safeCreateNotification`（`page_commented`，标题截断 40 字，正文 120 字摘要）
- [x] 1.2 `routes/comments.ts`：根评论传 `[page.createdById, page.updatedById]` 与页面标题，回复传 `[]`
- [x] 1.3 确认 `EMAIL_NOTIFICATION_TYPES` 不含 `page_commented`（`notification-email.test.ts` 已有该断言，无需新增）
## 2. 测试
- [x] 2.1 集成测试（新文件 `page-commented-notify.integration.test.ts`，6 例）：创建人 + 最后修改人各一条（标题、正文、payload）；同一人只一条；作者自评不通知；被 @ 的作者只收 `mention`；回复不触发；移出空间不通知
- [x] 2.2 跑 API 全量测试与 typecheck
## 3. 文档与验证
- [x] 3.1 更新 `docs/TECH_DESIGN.md` §4.10b（接收人规则、不发邮件）、`docs/PRD.md` F-NTF-E03（标注接收人口径与 done）、`docs/TASKS.md`（T-93 状态）
- [x] 3.2 手动冒烟（用户已验证）：A 创建页面，B 编辑后，C 发根评论 → A、B 铃铛未读 +1，标题「C 评论了「…」」，点击跳到该页；C 回复不再给 A、B 发；C 评论时 @A → A 只有一条「提及」
