## 1. API 与契约
- [x] 1.1 `packages/shared`：`CommentAuthor`、`PageVersionAuthor` 增加 `avatarUrl: string | null`
- [x] 1.2 评论：`authorSelect` 加 `avatarKey`、`avatarUrl`；`toPublicComment` 用 `publicAvatarUrl` 输出（列表、发表、解决/重新打开共用）
- [x] 1.3 版本：列表与详情的作者查询改用 `versionAuthorSelect`；`toPageVersionSummary` 输出 `avatarUrl`（未知作者 `null`）
- [x] 1.4 集成测试 `avatar-everywhere.integration.test.ts`（3 例）：评论根与回复作者 `avatarUrl` 为自定义代理地址 / GitHub 地址 / `null`，解决接口同形；版本列表与详情同理，未知作者 `null` 且名为「未知用户」；换头像后所有作者条目更新
## 2. Web
- [x] 2.1 `components/ui/user-avatar.tsx`：`UserAvatar({ name, avatarUrl, size })`（基于现有 `Avatar`，图片失败回退首字母）；`initialOf()` 抽到 `lib/user-initial.ts`，`UserMenu` 与资料页改用
- [x] 2.2 评论面板：线程与回复作者头像；输入框 @ 候选头像（`MentionCandidate` 带 `avatarUrl`）
- [x] 2.3 版本面板：版本作者头像
- [x] 2.4 成员管理页：成员头像
## 3. 编辑器
- [x] 3.1 `UserMentionCandidate` 增加可选 `avatarUrl`（仅列表展示，不写入节点 attrs）；`user-mention-list.tsx` 渲染头像（`<img>` 失败按 URL 记录后回退首字母，无 reset effect），样式加到 `globals.css`
- [x] 3.2 `page-body-editor.tsx`：候选项传 `avatarUrl`
## 4. 文档与验证
- [x] 4.1 更新 `docs/TECH_DESIGN.md`（§4.2a 头像使用范围、评论/版本作者字段）、`docs/UI_LAYOUT.md`（头像位置）、`docs/TASKS.md`（T-13 状态）
- [x] 4.2 跑 typecheck、API 测试、`@kb/editor` 测试；lint 不新增问题
- [x] 4.3 手动冒烟（用户已验证）：A 设置头像后发评论 / 保存页面 → B 打开评论与版本面板看到 A 的头像；无头像用户显示首字母；成员页显示头像；正文与评论输入 `@` 的候选列表有头像且键盘选择正常；A 移除头像后刷新，各处回退
