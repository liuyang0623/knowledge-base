# Tasks

## 1. 数据模型与共享契约

- [x] 1.1 扩展 Prisma：`User.passwordHash` 可空、`emailVerifiedAt`；新增 `EmailVerificationChallenge`、`OauthAccount`；运行 `pnpm db:migrate` 并在任务备注写清回滚（drop 新表/列）
  - 已应用 `20261125100000_auth_session`。回滚：`prisma migrate resolve --rolled-back 20261125100000_auth_session` 后手动 `DROP TABLE oauth_accounts, email_verification_challenges;` 并还原 `users` 列（或恢复迁移前备份）。
- [x] 1.2 更新 `@kb/shared` Zod（register / verify-email / resend / login）与用户公开类型；`pnpm --filter @kb/shared typecheck` 通过
- [x] 1.3 扩展 `@kb/api-client` 对应方法（credentials include）；typecheck 通过

## 2. Session 与邮箱注册登录 API

- [x] 2.1 实现密码哈希（argon2id）、Session 创建/校验/销毁、Cookie 读写插件与 `requireUser` 钩子；单测覆盖 token 哈希匹配与过期
- [x] 2.2 实现验证码生成/哈希/限流与邮件适配器（`AUTH_EMAIL_DRIVER=log|smtp`）；单测覆盖过期与尝试上限
- [x] 2.3 实现 `POST /auth/register`、`/auth/verify-email`、`/auth/resend-verification`、`/auth/login`、`/auth/logout`、`GET /auth/me`；集成测覆盖：注册发码→验码得 Cookie→me→logout→me 401，以及未验证不可密码登录
- [x] 2.4 更新 `.env.example` / `services/api/.env.example`（SESSION、SMTP、WEB_ORIGIN、AUTH_EMAIL_DRIVER）；文档字段与本地能启动 API 一致

## 3. GitHub OAuth

- [x] 3.1 实现 `/auth/github` 与 `/auth/github/callback`（state、换 token、拉用户、oauth_accounts 绑定规则按 design）；未配置 `GITHUB_CLIENT_ID` 时路由返回明确不可用
- [x] 3.2 集成测或手工脚本：模拟/录制回调成功种 Cookie；无 email 拒绝；二次登录不建重复用户（可用 mock GitHub）

## 4. Web 最小接入

- [x] 4.1 增加 `/register`（两步：提交资料→填验证码）、`/login`、登出；GitHub 按钮跳转 API；`credentials: "include"`；开发期 Next rewrite 或文档说明跨域 Cookie
- [x] 4.2 手动验收：邮箱注册→日志/邮件取码→登录态；密码登录；登出；（若有 GitHub App）OAuth 一轮
  - 集成测已覆盖邮箱闭环；GitHub 真机需配置 Client ID/Secret。本地：`pnpm docker:up`（至少 postgres）→ `pnpm db:migrate` → `pnpm dev`，打开 `/register`，验证码见 API 日志。

## 5. 收尾校验

- [x] 5.1 `pnpm lint`、`pnpm typecheck`、`pnpm test`、相关 build 通过；对照 `specs/user-auth/spec.md` 场景勾选完成情况

## Workflow follow-up

- 人工 Review proposal/specs/design 后执行 Apply（实现本清单）
- 实现并验收通过后 Archive `auth-session`，将 delta 合并进 `openspec/specs/user-auth/`
- 更新 `docs/TASKS.md` 中 T-10 / 相关项状态
