## 1. Schema & shared

- [x] 1.1 Prisma：`Space` 增加 `archivedAt DateTime?`，生成并应用迁移
- [x] 1.2 `@kb/shared`：扩展 `createSpace`/`updateSpace` Zod；导出 `PublicSpace` / 列表项（含可选 `role`）类型；必要时 `SpaceRole` 复用

## 2. API authorization & routes

- [x] 2.1 新增 `lib/space-auth.ts`：`getMembership`、`requireSpaceMember`、`requireSpaceAdmin`（非成员读详情 → 404）
- [x] 2.2 `POST /api/v1/spaces`：校验 body；事务创建 space + creator `admin`；slug 冲突 → 409
- [x] 2.3 `GET /api/v1/spaces`：当前用户成员空间；默认排除归档；可选 `includeArchived=true`
- [x] 2.4 `GET /api/v1/spaces/:id`：成员可读
- [x] 2.5 `PATCH /api/v1/spaces/:id`：admin 更新 name/slug/description
- [x] 2.6 `POST /api/v1/spaces/:id/archive`：admin 设 `archivedAt`
- [x] 2.7 注册路由；`pnpm --filter @kb/api typecheck`；curl/手工冒烟

## 3. Web UI

- [x] 3.1 API client：spaces CRUD + archive helpers（credentials include）
- [x] 3.2 `/spaces`：列表、创建表单、重命名/归档（admin 操作；列表可带 role）
- [x] 3.3 顶栏：链接到 `/spaces` 或展示当前空间入口
- [x] 3.4 未登录访问 `/spaces` → `/login`（可选加强）

## 4. Docs & verify

- [x] 4.1 更新 `docs/TECH_DESIGN.md` 空间 API 小节（若已有占位则补齐）
- [x] 4.2 端到端：注册/登录 → 创建空间 → 列表 → 更新 → 归档 → 列表消失
