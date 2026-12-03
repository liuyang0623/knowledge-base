# Proposal
## Why
T-12 之后用户可以设置头像，但头像只出现在右上角头像菜单与资料页。评论、版本历史、成员列表和 @ 选择器仍只显示昵称文字，协作时不容易一眼认出是谁（F-ACC-02 延伸）。
## What Changes
- API：作者字段补上 `avatarUrl`（取值规则与 `PublicUser.avatarUrl` 一致：自定义头像代理地址 → GitHub 头像 → `null`）
  - 评论作者 `CommentAuthor`（根评论与回复）
  - 版本作者 `PageVersionAuthor`（列表与详情）
  - 成员列表已返回完整 `PublicUser`，无需改动
- Web：新增通用 `UserAvatar` 组件（头像图 + 加载失败或无头像时显示昵称首字母），用于：
  - 评论面板：线程与回复的作者
  - 评论输入框的 @ 候选列表
  - 版本面板：每条版本的作者
  - 成员管理页：成员列表
- 编辑器 `packages/editor`：正文 `@` 候选列表显示头像（候选项新增可选 `avatarUrl`，图片加载失败回退首字母）
## 决定
- 头像都用 `<img>` 直接加载 `avatarUrl`，不预取、不内联；同一用户的地址相同，浏览器缓存复用（代理地址的重定向有 `private, max-age=300`）
- 头像地址在服务端计算，复用 `lib/public-user.ts` 的 `publicAvatarUrl`，各接口只多查 `avatarKey`、`avatarUrl` 两列
- 首字母取昵称首个字符并大写，与头像菜单一致；抽成 `initialOf()` 共用
## Non-goals
- 通知列表、首页列表、搜索结果显示头像
- 正文里已插入的 @ 提及芯片、评论里的 @ 文字标签、「已解决 · 解决人」显示头像
- 头像尺寸处理（服务端缩略图）
## PRD 覆盖
- **F-ACC-02** 个人资料（头像在协作界面展示）
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `page-comments`：作者字段含 `avatarUrl`，面板显示头像
- `page-versions`：作者字段含 `avatarUrl`，面板显示头像
- `user-profile`：新增「协作界面显示头像」要求（成员列表、@ 候选）
## Impact
- **API**：`routes/comments.ts`、`lib/public-comment.ts`、`routes/pages.ts`（版本）、`lib/public-page-version.ts`；无迁移
- **shared**：`CommentAuthor`、`PageVersionAuthor` 增加 `avatarUrl`
- **Web**：新组件 `components/ui/user-avatar.tsx`；`comments-panel.tsx`、`versions-panel.tsx`、`spaces/[id]/members/page.tsx`、`page-body-editor.tsx`（传候选头像）
- **editor**：`user-mention.tsx`（类型）、`user-mention-list.tsx`（渲染）、样式在 `apps/web/src/app/globals.css`
- **桌面 / 移动壳**：同 Web
