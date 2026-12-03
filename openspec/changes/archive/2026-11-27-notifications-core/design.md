# Design

## Context

- Prisma 已有 `notifications`（`userId/type/title/body/payload/readAt`）与 `notification_preferences`（T-81）。
- TECH_SELECTION：Domain Event → 站内落库 → 渠道适配器；Redis/邮件在 T-82。
- TECH_DESIGN 规划前缀 `/notifications`。见 proposal.md — Why。

## Goals / Non-Goals

**Goals:** 可复用的落库入口 + 用户列表/未读/已读 API + 契约与测试。

**Non-Goals:** 偏好 API、邮件、Web UI、评论触发、SSE。

## Decisions

1. **落库入口**（`services/api/src/lib/notifications.ts`）：  
   `createNotification({ userId, type, title, body?, payload? })` → insert。  
   - `type`：字符串；shared 常量枚举起步：`mention` | `comment_reply` | `page_commented` | `system`（可扩展）。  
   - `payload`：建议形状 `{ spaceId?: string, pageId?: string, commentId?: string, href?: string }`；Zod 宽松 object。  
   - **同步写库**即「入队」的 MVP 实现；导出同名 facade 便于 T-82 改为 `queue.add` 后再落库/扇出。本变更不引入 BullMQ。

2. **HTTP**（均需 `requireUser`）：  
   - `GET /api/v1/notifications?limit=&cursor=` → `{ notifications: PublicNotification[], nextCursor?: string }`  
   - `GET /api/v1/notifications/unread-count` → `{ count: number }`  
   - `POST /api/v1/notifications/:id/read` → `{ notification }` 或 `204`  
   - `POST /api/v1/notifications/read-all` → `{ updated: number }` 或 `204`  
   - 标读他人 id → **404**（不泄露存在性）。  
   - 列表：`where: { userId }`，`orderBy: createdAt desc`，`take: limit`（默认 20，max 50）；cursor = 上一页最后一条的 `createdAt+id` 或简单 offset（MVP 可用 `cursor` = id，实现选定写 TECH）。

3. **PublicNotification**：`{ id, type, title, body, payload, readAt, createdAt }`（ISO 时间）。

4. **无公开「任意创建通知」HTTP**（防滥用）；integration 测试直接调 `createNotification`。

5. **偏好表**：本变更不读写；落库不检查 `inApp`（站内常开；T-81 后再过滤外发渠道）。

## Risks / Trade-offs

- **[Risk] 同步写在请求路径** → 评论触发时多一次 insert，可接受；高峰再异步。  
- **[Risk] type 自由字符串** → 用常量 + Zod enum 收紧常用值，仍允许 `system`。  
- **[Risk] 无 UI** → T-83 接 API；可用 curl/integration 验收。

## Migration Plan

无新迁移（表已存在）。回滚：删路由与客户端方法。

## Open Questions

- （无）cursor 分页细节实现时选稳定方案并写 TECH_DESIGN。
