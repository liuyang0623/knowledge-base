# Design

## Context

- API：`listNotifications`、`unreadNotificationCount`、`markNotificationRead`、`markAllNotificationsRead`（T-80）。
- UI：`TopBar` / `MobileShell` 铃铛为占位角标「2」。
- 深链：`payload.spaceId` + `pageId` → `/spaces/{spaceId}?page={pageId}`；可选 `href`。
- 见 proposal.md — Why。

## Goals / Non-Goals

**Goals:** 真未读角标 + 面板列表 + 已读 + 深链跳转；WEB_UI toast。

**Non-Goals:** 偏好页、SSE、邮件、造数 UI。

## Decisions

1. **组件**：`NotificationsMenu`（或 `NotificationBell`）  
   - 挂载于 `TopBar` 与 `MobileShell` 铃铛位。  
   - 打开：Popover / 简易绝对定位面板（与 `SpaceSearchBox` 类似）或复用 `Sheet`（移动可 Sheet）。MVP 桌面下拉 + 移动同组件窄屏全宽下拉即可。  
   - 进入页面 / 登录后：`unreadNotificationCount`；打开面板时 `listNotifications({ limit: 20 })`；操作后刷新未读。

2. **角标**：`count > 0` 显示数字（>99 显示 `99+`）；`count === 0` 不渲染 Badge。

3. **交互**：  
   - 点击条目 → `markNotificationRead`（若 `readAt` 空）→ 导航 → 关面板。  
   - 「全部已读」→ `markAllNotificationsRead` → 刷新列表与角标。  
   - 失败 `toast.error`。

4. **鉴权**：401 时可不显示铃铛或显示但打开提示登录；与现有顶栏「登录/登出」并存——若无 cookie，请求失败则角标隐藏、不刷假数。

5. **轮询**：MVP 不做 SSE；可选打开面板时刷新 + 挂载时拉一次未读即可。

## Risks / Trade-offs

- **[Risk] Demo `/` 无登录** → 不请求或失败后静默隐藏角标。  
- **[Risk] 深链缺字段** → 仅标已读。  
- **[Risk] 无真实通知数据** → 验收用 API/`createNotification` 种子；文档写明。

## Migration Plan

纯前端。回滚还原假角标。

## Open Questions

- （无）
