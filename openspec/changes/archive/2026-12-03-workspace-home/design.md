# Design
## Context
- `/` 只做 `redirect("/spaces")`；登录（`next` 缺省）与 `auth/callback` 都跳 `/`。
- 已有接口：`GET /spaces`（含 `role`）、`GET /notifications`、`GET /notifications/unread-count`、`POST /notifications/:id/read`。
- 没有跨空间的页面查询接口；`pages` 只能按空间列出。
- 相关表：`pages(created_by_id, updated_by_id, updated_at, deleted_at)`、`page_versions(created_by_id, created_at)`（保存正文与首次发布时写入）、`comments(author_id, created_at)`；`spaces.archived_at`；`space_members`。
- `page_versions.created_by_id` 与 `comments.author_id` 当前无索引。
## Decisions
### 1. 「最近编辑」的口径
「我最近动过的页面」，时间取以下三者的最大值：
- 我写入的版本快照时间（`page_versions.created_by_id = me`，覆盖「我改过正文，之后别人又改了」的情况）
- 我创建页面的时间（`pages.created_by_id = me`，覆盖新建后还没写正文的页）
- 页面最后更新时间，且最后更新人是我（`pages.updated_by_id = me`，覆盖改标题、发布、移动）
只取我当前是成员、空间未归档、页面未软删的页面；按时间倒序取 10 条。
不选「空间内所有人最近更新的页面」：那更像动态流，噪声大，且与 PRD「最近编辑」的个人语义不符。
### 2. 「我参与评论的」口径
`comments.author_id = me` 的页面（含回复），按我在该页最近一次评论的时间倒序取 10 条；同样过滤成员、归档、软删。不含「仅被 @ 但未发言」的页面（那部分已在通知里）。
### 3. 接口
`GET /home` → `{ recentPages: HomePageItem[], commentedPages: HomePageItem[] }`
```ts
type HomePageItem = {
  id: string; title: string;
  spaceId: string; spaceName: string;
  at: string; // ISO，对应口径里的时间
};
```
- 需登录；数据天然只属于本人，无额外角色要求（viewer 也有自己的评论列表）。
- 两条 `$queryRaw` SQL（`Prisma.sql` 参数化），各自 `GROUP BY page` 取 `max(at)`，`LIMIT 10`。
- 成员关系在 SQL 里用 `JOIN space_members` 过滤，退出空间后对应页面立即不再出现。
- 为什么一个聚合接口而不是让前端拼：跨空间查询前端做不了（只有按空间的列表接口），拆成两个接口也没有复用价值。
### 4. 索引（迁移）
- `page_versions(created_by_id, created_at)`、`comments(author_id, created_at)`。
- `pages.created_by_id / updated_by_id` 不加：查询先按 `space_members` 收窄到我的空间，MVP 规模可接受；若后续首页变慢再补。
- 回滚：`DROP INDEX` 两个索引，不影响数据。
### 5. 未读通知模块
- 复用 `unreadNotificationCount()` 与 `listNotifications({ limit: 20 })`，前端过滤未读取前 5 条（通知接口无 `unread` 过滤参数，本次不扩展）。
- 点击行为与顶栏通知菜单一致：标已读 → 跳 `payload.href`。从 `notifications-menu.tsx` 抽出 `notificationDeepLink(payload)` 与 `markNotificationReadQuietly(item)`（失败 toast、不抛错）到 `lib/notifications.ts`，两处共用，避免行为漂移。
### 6. 页面与布局
- `app/page.tsx` 改为客户端首页：并行请求 `getHome`、`listSpaces`、未读数与通知列表；401 跳 `/login?next=/`。
- 页头：标题「首页」+ `NotificationsMenu` + `UserMenu`（与 `/spaces` 页一致的轻量页头，不套工作区三栏壳）。
- 桌面（≥ md）两列：左列「最近编辑」「我参与评论的」；右列「未读通知」「我的空间」「设置」。窄屏按此顺序单列。
- 每个模块独立空态文案；加载失败 toast，不插红色错误段落（WEB_UI 约定）。
- 页面项链接：`/spaces/{spaceId}?page={id}`，副文案「空间名 · 相对时间」。
- 顶栏「Knowledge」改为 `<Link href="/">`；移动列表页头面包屑改为「首页 / 空间」（移动端没有品牌位，否则回不到首页）。
## Risks
- 「最近编辑」三路 UNION 在页面很多时会变慢：已为版本表加索引，`pages` 两路先限定在我的空间内。
- 未读超过 20 条时，首页只能在前 20 条里取未读；未读数仍准确，完整列表在顶栏菜单。
## Rollback
回滚代码并执行迁移的 down（删两个索引）；`/` 恢复重定向即可。
