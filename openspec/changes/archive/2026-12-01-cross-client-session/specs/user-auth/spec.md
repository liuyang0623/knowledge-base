# Spec Delta

## MODIFIED Requirements

### Requirement: Session cookie persistence

系统 MUST 使用服务端会话 + HttpOnly Cookie 保持登录态。Cookie MUST 使用适合 Web 同源（或配置的共父域）的 SameSite 策略（MVP 默认 `Lax`）；生产环境 MUST 支持启用 `Secure`。可选 `Domain` MUST 仅在运维明确配置共父域时使用。会话 MUST 有过期时间；过期后 MUST 视为未登录。桌面/移动壳加载同一 Web 时 MUST 复用同一 Cookie 会话机制，不得另发一套会话凭证格式。（PRD F-ACC-01、F-SYNC-01；TECH Session Cookie）

#### Scenario: Authenticated me endpoint

- **WHEN** 客户端携带有效 Session Cookie 请求当前用户信息
- **THEN** 系统返回该用户的稳定标识、邮箱、显示名等公开资料字段（不含密码哈希）

#### Scenario: Missing or invalid session

- **WHEN** 客户端未携带 Cookie 或 Cookie 对应会话不存在/已过期
- **THEN** 当前用户接口返回未认证状态（如 401），且不创建新会话

#### Scenario: Cookie flags suitable for same-site web shells

- **WHEN** 服务在默认开发配置下签发 Session Cookie
- **THEN** Cookie 为 HttpOnly、SameSite=Lax、Path=/，且未强制错误的跨站 Domain（除非显式配置 `COOKIE_DOMAIN`）
