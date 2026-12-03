## 1. Schema & shared & auth

- [x] 1.1 Prisma：`Page.deletedAt`；迁移并 apply；rollback 备注
- [x] 1.2 `@kb/shared`：补齐 Page 类型含 `deletedAt?` 或响应不含；确认 create/update Zod
- [x] 1.3 `requireSpaceEditor`（admin|editor）

## 2. API

- [x] 2.1 `POST /spaces/:spaceId/pages`：校验父页；写 createdBy/updatedBy
- [x] 2.2 `GET /spaces/:spaceId/pages`：成员；排除已删；PageSummary 列表
- [x] 2.3 `GET /pages/:id`：成员；已删 → 404
- [x] 2.4 `PATCH /pages/:id`：editor+；父页/状态/标题/contentJson；刷新 updatedBy
- [x] 2.5 `DELETE /pages/:id`：软删；有未删子 → 409 HAS_CHILDREN
- [x] 2.6 注册路由；integration 测试；`pnpm --filter @kb/api typecheck`

## 3. Client & Web

- [x] 3.1 api-client：pages CRUD helpers
- [x] 3.2 `/spaces/[id]/pages` 最小 UI（列表/新建/状态/软删 + ConfirmDialog）
- [x] 3.3 从空间相关页入口链到页面列表

## 4. Docs & verify

- [x] 4.1 更新 `docs/TECH_DESIGN.md` 页面 API
- [x] 4.2 冒烟：创建根/子页 → 发布 → 列表 → 软删；viewer 只读
