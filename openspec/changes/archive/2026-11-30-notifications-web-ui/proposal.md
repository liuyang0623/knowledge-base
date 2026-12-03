# Proposal

## Why

通知 API（T-80）已可用，但顶栏铃铛仍是假未读「2」，用户无法在 Web 查看站内通知、标已读或按深链跳转，F-ACC-03 UI 未闭环。

## What Changes

- 桌面 `TopBar`（及移动壳顶栏同类入口）：拉取真实未读数；打开通知面板列出最近通知
- 点击条目：标已读（若未读）并按 `payload.spaceId`/`pageId`（或 `href`）跳转；提供「全部已读」
- 空态 / 加载 / 失败符合 WEB_UI（toast，无正文红字）
- 文档回写 T-83、TECH_DESIGN / UI_LAYOUT

## Non-goals

- 通知偏好设置页（**T-81**）
- 邮件 / Push（**T-82** / 二期）
- SSE 实时推送（可轮询或打开面板时刷新）
- 评论/@ 产生通知（**T-92**）；可用 API/脚本造数验收

## PRD 覆盖

- **F-ACC-03** 站内通知列表、未读数、标记已读（Web UI）
- **F-NTF-01** 深链跳转（客户端）

## Capabilities

### New Capabilities

- `notifications-ui`: Web 通知中心与顶栏未读

### Modified Capabilities

- （无）— API 已由 `notifications` 覆盖

## Impact

- **apps/web**：`TopBar`、`MobileShell`（铃铛）、新面板/组件；`api.listNotifications` 等
- 无后端/迁移
