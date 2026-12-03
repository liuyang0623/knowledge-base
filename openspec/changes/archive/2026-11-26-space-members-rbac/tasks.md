## 1. Shared & auth helpers

- [x] 1.1 `@kb/shared`：`addSpaceMemberSchema`（email+role）、`updateSpaceMemberRoleSchema`（role）；导出成员列表项类型
- [x] 1.2 `lib/space-auth.ts`（或 `space-members.ts`）：`countAdmins`、`assertNotLastAdmin`；必要时整理导出

## 2. API routes

- [x] 2.1 `GET /spaces/:spaceId/members`：成员可读；含 PublicUser
- [x] 2.2 `POST /spaces/:spaceId/members`：admin；按邮箱添加；USER_NOT_FOUND / ALREADY_MEMBER
- [x] 2.3 `PATCH /spaces/:spaceId/members/:userId`：admin 改角色；LAST_ADMIN
- [x] 2.4 `DELETE /spaces/:spaceId/members/:userId`：admin 移除他人，或本人退出；LAST_ADMIN
- [x] 2.5 注册路由；integration 测试（加人→改角色→列表→移除/退出→最后 admin 拒绝）；`pnpm --filter @kb/api typecheck`

## 3. Web UI

- [x] 3.1 api-client：members list/add/update/remove helpers
- [x] 3.2 `/spaces/[id]/members`：列表、添加表单、改角色、移除、退出
- [x] 3.3 `/spaces` 列表入口链到成员页

## 4. Docs & verify

- [x] 4.1 更新 `docs/TECH_DESIGN.md` 成员 API 小节
- [x] 4.2 手工/测试：两用户跨空间不可管理；最后 admin 不可降级/退出
