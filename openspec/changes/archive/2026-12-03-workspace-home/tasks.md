## 1. 数据与 API
- [x] 1.1 Prisma 迁移：`page_versions(created_by_id, created_at)`、`comments(author_id, created_at)` 索引；run migrate，并在迁移说明中写回滚（DROP INDEX）。生成时移除了 Prisma 误提议的 `DROP INDEX "pages_search_text_trgm_idx"`
- [x] 1.2 `packages/shared`：`HomePageItem`、`HomeFeed` 类型
- [x] 1.3 `services/api/src/routes/home.ts`：`GET /home`（两条参数化 SQL，成员/归档/软删过滤，各 LIMIT 10），在 `server.ts` 注册
- [x] 1.4 `packages/api-client`：`getHome()`
- [x] 1.5 集成测试 `home.integration.test.ts`：401；新建页出现在最近编辑；他人编辑不进入我的列表；我编辑后他人再编辑仍保留且 `at` 为我的时间；回复计入参与评论、仅被 @ 不计入；移出空间、空间归档、页面软删后不出现
## 2. Web 首页
- [x] 2.1 抽出 `lib/notifications.ts`（`notificationDeepLink`、`markNotificationReadQuietly`），`NotificationsMenu` 改用它，行为不变
- [x] 2.2 `app/page.tsx` 首页：并行加载 home、空间、未读数、通知；401 → `/login?next=/`；失败 toast
- [x] 2.3 模块组件：最近编辑、我参与评论的、未读通知（≤5，点击标已读并跳转）、我的空间（含「管理空间」）、通知设置入口；各自空态
- [x] 2.4 布局：桌面两列、窄屏单列
- [x] 2.5 `top-bar.tsx`：「Knowledge」链接到 `/`；移动列表页头面包屑增加「首页 /」
## 3. 文档与验证
- [x] 3.1 更新 `docs/TECH_DESIGN.md`（§4.11c `GET /home` 口径与索引）、`docs/UI_LAYOUT.md`（首页模块与布局）、`docs/TASKS.md`（T-25 状态）
- [x] 3.2 跑 typecheck、API 测试；lint 不新增问题
- [x] 3.3 手动冒烟（用户已验证）：登录后落到首页 → 最近编辑/参与评论有数据并可跳转 → 未读通知点击后已读并跳转 → 空间卡片进入工作区 → 工作区点「Knowledge」回首页 → 窄屏单列 → 新账号各模块空态
