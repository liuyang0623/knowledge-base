# Proposal

## Why

通知已落库（T-80/T-92），但用户无法配置渠道偏好；邮件工人（T-82）也缺少可读开关。需提供站内常开 + 邮件开关的读写 API 与简单设置 UI（F-NTF-03）。

## What Changes

- `GET` / `PATCH` 当前用户通知偏好（表已有：`notification_preferences`）
- 无行时返回默认（`inApp=true`、`email=true`、push 渠道默认关）；PATCH upsert
- **站内 `inApp` 常开**：不可关闭（拒绝或忽略 false）
- **邮件 `email`** 可开关；`webPush` / `appPush` MVP 只读展示或暂不暴露写（二期）
- Web：设置页或账号菜单入口；失败 toast
- shared / api-client / TECH 回写；本变更不接邮件发送

## Non-goals

- 邮件实际发送（**T-82**）
- Web Push / App Push 投递与 Token（T-110 / 二期）
- 免打扰 / 频控（T-203）
- 改 T-92 站内写入逻辑（站内常开，无需按 inApp 过滤）

## PRD 覆盖

- **F-NTF-03** 用户通知偏好：按渠道开关

## Capabilities

### New Capabilities

- `notification-preferences`: 用户渠道偏好读写与设置 UI

### Modified Capabilities

- （无强制修改既有 notifications 列表行为）

## Impact

- **services/api**：preferences 路由 + integration
- **apps/web**：设置 UI（桌面/移动同 Web）
- **packages/shared**、**api-client**
