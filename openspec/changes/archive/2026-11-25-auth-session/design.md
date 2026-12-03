# Design

## Context

- 现状：`services/api` 仅有 health；Prisma 已有 `User`（`passwordHash` 非空）与 `Session`；`@kb/shared` 有简版 register/login Zod；Web 无登录页。
- 约束：对齐 `docs/TECH_SELECTION.md` — Session + HttpOnly Cookie、argon2/bcrypt、Fastify、Zod 共享；邮件走 SMTP 适配器（本变更只用于验证码，不接通知中心事件总线）。
- 产品拍板：邮箱 = **密码登录 + 注册时邮箱验证码**；另支持 **GitHub OAuth**（相对 TECH「OAuth 二期」提前，属本变更明确分歧）。
- 动机与范围见 `proposal.md`；行为契约见 `specs/user-auth/spec.md`。

## Goals / Non-Goals

**Goals:**

- 可测的注册→验码→会话、密码登录/登出、`/me`、GitHub OAuth 闭环
- Cookie 会话可被后续空间/页面 API 复用（预留 `requireUser` 钩子）
- 开发环境无 SMTP 时可用「日志打印验证码」降级，不阻断联调

**Non-Goals:**

- 忘记密码、改密、邮箱变更、账号合并 UI 全流程
- Redis Session（本变更 Session 落 PG；Redis 留给通知队列）
- 原生 iOS/Android GitHub SDK；壳仅共用 Web Cookie
- 完整通知中心 / 邮件营销

## Decisions

### 1. 会话：PG Session 表 + 不透明 Cookie

- Cookie 名：`kb_session`（可配置）；值 = 随机 token；库内存 **SHA-256(token)**。
- 属性：`HttpOnly`、`Secure`（生产）、`SameSite=Lax`、`Path=/`；`Max-Age`/`Expires` 与 `sessions.expires_at` 一致（建议 30 天，滑动续期可后置）。
- CSRF：浏览器 Cookie + SameSite=Lax 覆盖常规导航；对 cookie 态写操作后续可加 CSRF token；本变更登录/注册/OAuth 回调以表单/JSON + 同源为主。
- **备选**：JWT 存 Cookie — 难吊销；Redis Session — MVP 少一组件。落选。

### 2. 邮箱注册两步

1. `POST /api/v1/auth/register`：校验 Zod → 创建/更新 **未验证** 用户或 pending 记录 → 生成 6 位数字码 → 哈希入库 → 发邮件。
2. `POST /api/v1/auth/verify-email`：校验码 → `emailVerifiedAt` 置时 → 建 Session → Set-Cookie。

实现倾向：**先写 User（`emailVerifiedAt=null`，`passwordHash` 已设）**，避免单独 pending 表；重复 register 对未验证邮箱允许重发码（限流下）。

密码：`argon2id`（优先）或 bcrypt；GitHub-only 用户 `passwordHash` **可空**。

### 3. 验证码存储

- 表 `email_verification_challenges`：`id`、`email`、`codeHash`、`expiresAt`、`attempts`、`consumedAt`、`purpose=register`。
- TTL 10 分钟；最多 5 次尝试；发送间隔 ≥ 60s；同邮箱每小时上限（如 10）。
- 开发：`AUTH_EMAIL_DRIVER=log|smtp`；`log` 时验证码打 API 日志（禁止生产默认）。

### 4. GitHub OAuth

- 标准授权码：`GET /api/v1/auth/github` → redirect；`GET /api/v1/auth/github/callback`。
- state 存签过名的短期 cookie/参数防 CSRF。
- 表 `oauth_accounts`：`provider=github`、`providerUserId`、`userId`、`rawProfile`（可选）、unique(provider, providerUserId)。
- **邮箱冲突规则**：
  - GitHub 主邮箱已对应 **已验证** 本地用户 → **关联** `oauth_accounts` 到该用户并登录（不覆盖密码）。
  - 主邮箱对应 **未验证** 本地用户 → 关联并标记邮箱已验证（GitHub 已验证邮箱视为可信）后登录。
  - 无邮箱权限 / 无邮箱 → 用 `users.email` 占位策略：`github_<id>@users.noreply.github.com` 或拒绝并要求公开邮箱；**默认：若无 email 则拒绝并返回明确错误**（更安全）。
- 回调成功后 302 到 `WEB_ORIGIN/auth/callback`（或配置路径），Cookie 已种在 API 域；若 Web/API 跨域，需共父域 Cookie 或 BFF — **MVP 假定开发期 API 与 Web 通过 CORS credentials + 同站代理或同父域**；设计上 API Set-Cookie 的 `Domain` 可配置。

相对 TECH「OAuth 二期」：**本变更提前做 GitHub**，其余三方仍非目标。

### 5. API 一览（均前缀 `/api/v1`）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/auth/register` | 发验证码 |
| POST | `/auth/verify-email` | 验码并登录 |
| POST | `/auth/resend-verification` | 重发（限流） |
| POST | `/auth/login` | 邮箱密码登录 |
| POST | `/auth/logout` | 登出 |
| GET | `/auth/me` | 当前用户 |
| GET | `/auth/github` | 开始 OAuth |
| GET | `/auth/github/callback` | OAuth 回调 |

错误体统一：`{ error: { code, message } }`。

### 6. Web

- 路由：`/login`、`/register`（含验码步骤）、登出按钮；「使用 GitHub 登录」链到 API `/auth/github`。
- `fetch` 一律 `credentials: "include"`；`NEXT_PUBLIC_API_URL` 指向 API。
- 本变更不做完整 AppShell 鉴权门闸（可做最小 redirect）；完整门闸留给接入空间后的 change。

### 7. Schema 迁移要点

- `User.passwordHash` → 可选；加 `emailVerifiedAt DateTime?`。
- 新增 `EmailVerificationChallenge`、`OauthAccount`。
- 保留现有 `Session`。

迁移：`prisma migrate`；回滚：down migration 删除新表/列（注意已有数据）。

## Risks / Trade-offs

- [跨域 Cookie] → 开发用 Next rewrite 代理 `/api` 到 Fastify，或配置共父域；文档写清。
- [SMTP 未配置] → `AUTH_EMAIL_DRIVER=log`；CI 用 log。
- [GitHub 邮箱隐私] → 无 email 则拒绝，避免幽灵账号。
- [提前 OAuth] → 与 TECH 分期不一致但已在 proposal 标明；增加密钥与回调运维成本。
- [未验证用户行堆积] → 定时清理或注册覆盖更新；限流降低滥用。

## Migration Plan

1. 扩展 `.env.example` 与 Compose 无强依赖（SMTP/GitHub 可选）。
2. 应用 Prisma migrate；生成 client。
3. 部署 API → 再开 Web 登录页。
4. 回滚：回退迁移 + 关掉 OAuth 路由 feature flag（可选 env `GITHUB_CLIENT_ID` 空则禁用）。

## Open Questions

- 生产环境 Web 与 API 最终域名是否共父域（影响 Cookie `Domain`）— 实现时按 env 配置，不改 spec。
- 验证码邮件模板文案/品牌名 — 可用占位「Knowledge Base」。
