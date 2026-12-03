# Design

## Context

- 会话已落地：`services/api` PG Session + `kb_session` HttpOnly Cookie（`SameSite=lax`，`COOKIE_SECURE` / `COOKIE_DOMAIN` 可配）；Web `createApiClient({ credentials: "include" })`；Next `rewrites` 将 `/api/*` 代理到 Fastify（开发同源种 Cookie）。
- Tauri / Capacitor 仅加载 `KB_WEB_URL`（默认 `http://localhost:3000`）；Android 模拟器常用 `http://10.0.2.2:3000`；真机需局域网 IP。
- CORS：`@fastify/cors` + `CORS_ORIGIN` 列表 + `credentials: true`；直连跨站时才关键。
- 开放问题（TECH §9）：生产 Web/API 是否共父域。见 `proposal.md` 动机。

## Goals / Non-Goals

**Goals:**

- 冻结 MVP 策略：**壳 → Web → 同源 `/api` 代理 → API**；三端验证清单可重复执行
- 文档矩阵覆盖 localhost / 模拟器别名 / 局域网 / 生产共域；标出失败配置
- 仅在验证发现缺口时改 CORS 示例、Cookie 环境说明或小修复（不改 Session 表）

**Non-Goals:**

- JWT、Redis Session、原生 Keychain Token
- 完整 CSRF 双 Cookie；跨设备强制单会话
- 改变 OAuth 回调 URL 产品行为（仅文档与 Cookie 域对齐）

## Decisions

### 1. 开发默认：同源代理，不直连 API

- **选定**：`NEXT_PUBLIC_API_URL` 空 → 浏览器/WebView 请求同源 `/api/v1/*`，Cookie 宿主 = Web 源；Next 服务端转发到 Fastify。
- **备选**：Web 直连 `localhost:4000` + CORS credentials — 跨站，`SameSite=Lax` 在部分导航/POST 场景fragile；壳内易踩。落选为默认。
- 若必须直连：须共父域 + `COOKIE_DOMAIN`，且 `CORS_ORIGIN` 含该 Web 源。

### 2. Cookie 属性保持现状，生产共域可选

| 属性 | MVP |
|---|---|
| Name | `SESSION_COOKIE_NAME`（默认 `kb_session`） |
| HttpOnly | 是 |
| SameSite | `lax` |
| Secure | `COOKIE_SECURE=true` 或 production |
| Domain | 默认省略（host-only）；生产共父域时设 `COOKIE_DOMAIN` |

- **不**为 Android/iOS 单独改 SameSite=None（需 Secure + HTTPS，开发 HTTP 不适用）。
- 生产推荐：`app.example.com` + `api.example.com` 共 `.example.com`，或网关同域反代（更优，可继续省略 Domain）。

### 3. CORS 与壳 Origin

- 同源代理路径下 CORS 不参与 Cookie 保持。
- 文档要求：`CORS_ORIGIN` 含所有会直连 API 的 Web 源（含 `http://10.0.2.2:3000`、`http://<LAN>:3000` 若误配直连）。
- 实现侧：若验证发现缺省列表过窄，扩展 `.env.example` / OPS 示例；代码已支持逗号分隔多 Origin，优先改文档与示例而非硬编码。

### 4. 验证矩阵（人工 + 可选轻量自动化）

每端固定步骤：未登录 → 登录 → `/spaces` 或 `me` 成功 → 登出 → 再请求失败。

| 客户端 | Web 源示例 | 备注 |
|---|---|---|
| 浏览器 | `http://localhost:3000` | 基线 |
| Tauri | 同左（`KB_WEB_URL`） | 与浏览器共享策略，非共享 Cookie 存储 |
| Capacitor Android | `http://10.0.2.2:3000` | 已 `allowedDevOrigins` |
| Capacitor iOS / 真机 | `http://<LAN-IP>:3000` | HTTP 明文；ATS 开发例外已在壳侧处理则沿用 |

自动化：优先 API 集成测已覆盖 Cookie 签发/注销；本变更不强制 E2E 壳测，以 OPS 清单为准。

### 5. 三端「一致」的含义

- **账号与数据**：同一 API + 同一用户 Session 模型 → 各端各自登录后看到同一后端数据（F-SYNC-01）。
- **不要求**：浏览器登录态自动出现在桌面/手机（各 WebView/浏览器 Cookie jar 隔离）——文档写清，避免误解「同步登录态」。

## Risks / Trade-offs

- [误解「三端单点登录」] → 文档明确为「同机制、同后端」，非共享 Cookie jar
- [真机 HTTP / Secure] → 开发关闭 Secure；生产 HTTPS + Secure
- [误设 `NEXT_PUBLIC_API_URL`] → OPS 失败配置专节；壳 README 警告
- [GitHub OAuth 回调域] → Cookie 种在 API 宿主；若无代理/共域，回调后 Web 读不到 Cookie → 文档要求开发走代理或共域
- [SameSite=None 诱惑] → 拒绝作为 MVP 默认，避免 HTTP 开发不可用

## Migration Plan

- 无 schema 迁移。
- 运维：更新 `.env.example` / OPS；已有部署核对 `CORS_ORIGIN`、`COOKIE_*`。
- 回滚：还原文档与任何 CORS/示例改动即可。

## Open Questions

- 生产最终选「共父域 Cookie」还是「同域网关反代」——本变更两种都文档化，部署拍板前开发以同源代理为准。
