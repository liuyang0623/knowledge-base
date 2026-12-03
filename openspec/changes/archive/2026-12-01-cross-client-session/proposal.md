# Proposal

## Why

桌面（T-122）与移动壳（T-123）已能加载同一 Web，但三端 Session Cookie（`kb_session`）在开发代理、模拟器源、真机局域网与生产共域下的行为尚未系统验证与文档化。F-SYNC-01 要求账号跨端一致；不定策略，登录态在壳内易踩 SameSite / CORS / Secure 坑。

## What Changes

- 明确 **开发默认路径**：Web 同源 `/api` rewrite + `credentials: include`；壳加载同一 Web 源，会话与浏览器一致
- 补齐 **CORS / Cookie 环境矩阵**（localhost、`10.0.2.2`、局域网 IP、生产共父域）与 OPS/TECH 说明
- 按需修正：允许列表 Origin、Cookie `Domain`/`Secure`/`SameSite` 配置缺口；不改会话存储模型
- 提供 **可勾选的三端登录→me→登出验证清单**（浏览器 / Tauri / Capacitor）

## Non-goals

- 改用 JWT / Redis Session / 原生独立 Token 通道
- 完整 CSRF Token 方案（SameSite=Lax + 同源代理仍为 MVP 基线）
- Push、离线同步、跨设备「单点踢出」产品策略
- 移动轻编辑（T-121）、MVP 验收总表（T-133）

## Capabilities

### New Capabilities

- `cross-client-session`：三端（浏览器 Web、Tauri、Capacitor）共用 Cookie 会话的策略、环境与可验证行为（F-SYNC-01）

### Modified Capabilities

- `user-auth`：补充跨客户端下 Session Cookie 属性与同源/共域约束的可测要求（不改注册登录 API 形态）

## Impact

- **PRD**：F-SYNC-01（主）；依赖既有 F-ACC-01 Cookie 会话
- **Web**：继续默认空 `NEXT_PUBLIC_API_URL` + rewrite；文档禁止壳内误配直连 API 导致跨站 Cookie 失败
- **Desktop / Mobile**：壳仅加载 Web；验证路径写入 OPS 与各 README
- **API**：可能扩展 `CORS_ORIGIN` 文档/示例；Cookie 仍 HttpOnly + SameSite=Lax + 可选 Domain
- **无 BREAKING** 公共 API；环境变量语义澄清
