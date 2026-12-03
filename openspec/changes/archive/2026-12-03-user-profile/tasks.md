## 1. 数据与契约
- [x] 1.1 Prisma：`User.avatarKey String? @map("avatar_key")`；生成迁移并删掉误提议的 `DROP INDEX "pages_search_text_trgm_idx"`；run migrate，迁移注释写回滚（DROP COLUMN）
- [x] 1.2 `packages/shared`：`updateProfileSchema`（strict，`displayName` trim 1–64）、`avatarPresignSchema`（三种 MIME、≤ 2 MiB）、`avatarCompleteSchema`、`AVATAR_MAX_BYTES` / `AVATAR_MIME_TYPES`（`schemas/profile.ts`）
- [x] 1.3 `lib/public-user.ts`：按 `avatarKey` → 代理地址、否则 GitHub `avatarUrl`、否则 null 计算
## 2. API
- [x] 2.1 `PATCH /auth/me`（昵称；放在 `routes/profile.ts`）
- [x] 2.2 `routes/profile.ts`：`POST /auth/me/avatar/presign`、`POST /auth/me/avatar/complete`（键归属正则、HEAD 校验大小与类型）、`DELETE /auth/me/avatar`、`GET /users/:id/avatar`（302 + `Cache-Control`）；在 `server.ts` 注册
- [x] 2.3 `packages/api-client`：`updateProfile`、`presignAvatar`、`completeAvatar`、`removeAvatar`
- [x] 2.4 集成测试 `profile.integration.test.ts`（6 例，内存存储替身）：改名成功/空白/超长/多余字段/401；presign 拒 GIF、SVG、超大；complete 拒他人前缀、任意键、对象不存在、实际超大、实际类型不符、无类型；成功后 `avatarUrl` 变化且 `/auth/me` 一致；移除后回退 GitHub 头像或 null；读取 302 / 404 / 401；存储未配置 503 且仍可改名
## 3. Web
- [x] 3.1 `/settings/profile` 页面：头像预览、上传（`lib/profile.ts` 前端格式/大小校验 → presign → PUT → complete）、移除（ConfirmDialog，仅自定义头像可移除）、昵称编辑保存；toast 反馈；页头含 `UserMenu`
- [x] 3.2 `UserMenu`：`AvatarImage` + 首字母兜底；「个人资料」入口；监听 `kb:me-updated`
- [x] 3.3 首页「设置」模块增加「个人资料」
## 4. 文档与验证
- [x] 4.1 更新 `docs/TECH_DESIGN.md`（§4.2 新接口、§4.2a 头像存储与 `avatarUrl` 规则）、`docs/SECURITY.md`（头像一节）、`docs/TASKS.md`（T-12 状态、新增 T-13）、`docs/PRD.md`（F-ACC-02）
- [x] 4.2 跑 typecheck、API 测试；lint 不新增问题
- [x] 4.3 手动冒烟（用户已验证）：头像菜单 → 个人资料 → 改昵称保存（菜单即时更新）→ 上传 PNG（资料页与菜单显示新头像，刷新仍在）→ 选 3 MiB 或 GIF 被拦 → 移除确认后回退 → 首页「设置」有入口 → 窄屏可用
