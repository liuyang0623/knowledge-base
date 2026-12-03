# Design

## Context

- Prisma 已有 `notification_preferences`（`userId` PK；`inApp`/`email`/`webPush`/`appPush`）。
- 见 proposal.md — Why；邮件发送 T-82；站内写入 T-92 不按 inApp 过滤（常开）。

## Goals / Non-Goals

**Goals:** GET/PATCH 本人偏好；默认值；inApp 常开；Web 简单设置页。

**Non-Goals:** 新表、邮件工人、Push 授权、免打扰。

## Decisions

1. **API**  
   - `GET /notifications/preferences` → `{ preferences: PublicNotificationPreferences }`  
   - `PATCH /notifications/preferences` body `{ email?: boolean }`（可选扩展只读字段不写）  
   - 无行：GET 合成默认，不强制 insert；PATCH 时 upsert。

2. **inApp 常开**：响应始终 `inApp: true`；若 body 含 `inApp: false` → `400`（明确失败，便于测试）。不接受客户端把站内关掉。

3. **Push 字段**：响应可带 `webPush`/`appPush`（默认 false），PATCH MVP **忽略**写请求（或 400 unsupported）；UI 可不展示或标「即将推出」。

4. **Web**：新页 `/settings/notifications`（或 `/settings`）；顶栏/用户菜单链入。开关 + 保存或即时 PATCH；toast。

5. **与 T-82**：工人读 `email` 字段决定是否入队；本变更只保证可读可写。

## Risks / Trade-offs

- **[Risk] GET 不落库默认** → 工人需 `findUnique` 空则当 email=true；文档写明。  
- **[Risk] 设置页入口弱** → 至少菜单一项；可后续再打磨。

## Migration Plan

1. 无 schema 迁移（表已有）。  
2. 回滚：删路由与 UI。

## Open Questions

- （无）
