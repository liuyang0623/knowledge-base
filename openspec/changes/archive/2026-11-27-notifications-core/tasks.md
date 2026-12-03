# Tasks

## 1. 服务与契约

- [x] 1.1 shared：`Notification` 类型、`type` 常量/Zod、query schema；api-client：`listNotifications` / `unreadCount` / `markNotificationRead` / `markAllNotificationsRead`
- [x] 1.2 `createNotification` + `toPublicNotification`；单测或轻量单元覆盖 payload/默认值

## 2. API 与文档

- [x] 2.1 路由注册：列表、未读数、单条已读、全部已读；仅本人；integration：写入可见、未读计数、标读/全部已读、他人 404、未登录 401
- [x] 2.2 更新 `docs/TECH_DESIGN.md`、`docs/TASKS.md` T-80、`docs/PRD.md` F-NTF-01/F-ACC-03；typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `notifications-core`，delta 同步进 `openspec/specs/notifications/`
- 下一任务：**T-83** `notifications-web-ui` 或 **T-81** `notification-preferences`（∥）；评论链待 T-80 后 **T-90**
