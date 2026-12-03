# cross-client-session Specification

## Purpose

定义浏览器 Web、Tauri 桌面壳与 Capacitor 移动壳共用同一服务端 Session Cookie 的可观察行为与环境约束，使三端登录态与账号数据一致（PRD F-SYNC-01）。

## Requirements

### Requirement: Same session cookie across clients

三端 MUST 使用与浏览器 Web 相同的服务端 Session + HttpOnly Cookie（默认名 `kb_session`）识别用户；壳 MUST NOT 引入独立原生 Token 通道作为 MVP 鉴权路径。在推荐开发配置下（壳加载 Web 源，Web 经同源 `/api` 代理访问 API），用户在任一客户端登录后，该客户端内后续带 Cookie 的请求 MUST 能识别同一用户。（PRD F-SYNC-01、F-ACC-01）

#### Scenario: Browser login persists via same-origin API proxy

- **WHEN** 用户在浏览器打开 Web，且前端以同源 `/api`（空或未设直连 API 基址）登录成功
- **THEN** 后续 `GET /auth/me`（经同源代理）返回该用户，且 Cookie 为 HttpOnly

#### Scenario: Desktop shell shares Web session path

- **WHEN** 用户在 Tauri 壳内加载同一 Web 源并完成登录
- **THEN** 壳内会话行为与浏览器一致：可访问需登录的空间列表，且不依赖桌面专用鉴权 API

#### Scenario: Mobile shell shares Web session path

- **WHEN** 用户在 Capacitor WebView（或文档允许的窄视口等价验证）加载同一 Web 源并完成登录
- **THEN** 壳内会话行为与浏览器一致：可访问需登录的空间列表，且不依赖移动专用鉴权 API

#### Scenario: Logout clears session on that client

- **WHEN** 用户在任一客户端登出
- **THEN** 该客户端后续仅凭原 Cookie 的请求被视为未登录（如 `/auth/me` → 401）

### Requirement: Documented origin and cookie matrix

仓库 MUST 文档化开发与生产下 Web 源、API 代理/CORS、Cookie `Secure`/`SameSite`/`Domain` 的推荐组合，并标明已知失败配置（例如壳或 Web 将 API 基址指到跨站源且无共父域时 Cookie 无法保持）。（PRD F-SYNC-01；OPS）

#### Scenario: Operator follows OPS matrix

- **WHEN** 开发者按 OPS/TECH 配置本地三端联调
- **THEN** 文档给出至少：localhost Web+代理、Android 模拟器 Web 源别名、真机局域网 Web 源、生产共父域 Cookie Domain 的说明

#### Scenario: Misconfigured cross-site API base is called out

- **WHEN** 文档描述将前端 API 基址直连到与 Web 不同站的 API 且未配置共父域
- **THEN** 文档明确该配置可能导致登录 Cookie 无法跨请求保持，并指向推荐同源代理或共域方案

### Requirement: CORS allows configured Web origins with credentials

当请求绕过同源代理、浏览器/WebView 直连 API 时，API MUST 仅对配置的 Web Origin 列表反射 CORS，并允许 `credentials`；未列出的 Origin MUST NOT 获得带凭证的跨域成功响应。（PRD F-SYNC-01）

#### Scenario: Listed origin with credentials

- **WHEN** 配置中的 Web Origin 发起带 Cookie 的跨域 API 请求
- **THEN** 响应包含允许该 Origin 与 credentials 的 CORS 头（在服务已启用 CORS 时）

#### Scenario: Unlisted origin denied for credentialed CORS

- **WHEN** 未在允许列表中的 Origin 发起跨域凭证请求
- **THEN** API 不将该 Origin 列为允许的 credentialed CORS 源
