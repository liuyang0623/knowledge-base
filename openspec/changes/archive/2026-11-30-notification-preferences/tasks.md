# Tasks

## 1. API

- [x] 1.1 shared：`PublicNotificationPreferences` + PATCH schema；api-client GET/PATCH
- [x] 1.2 路由 GET（默认合成）/ PATCH（upsert；`inApp:false`→400）；integration 覆盖

## 2. Web 与文档

- [x] 2.1 设置页：站内常开说明 + 邮件开关；入口；失败 toast
- [x] 2.2 更新 TECH_DESIGN / TASKS T-81 / PRD F-NTF-03；typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `notification-preferences`，同步 `openspec/specs/notification-preferences/`
- 下一任务：**T-82** `notification-email`（依赖 T-81）
