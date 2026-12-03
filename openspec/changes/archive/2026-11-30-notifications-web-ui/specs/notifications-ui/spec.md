# Spec Delta: notifications-ui

## Purpose

在 Web 顶栏展示未读数，并提供站内通知列表、标已读与深链跳转。（PRD F-ACC-03、F-NTF-01）

## ADDED Requirements

### Requirement: Top-bar unread badge

已登录用户在桌面顶栏（及移动壳对应铃铛入口）MUST 看到基于 API 的未读数量；未读为 0 时 MUST NOT 显示误导性假数字（隐藏角标或显示 0 的约定实现选定并一致）。未登录或 Demo 无会话时可不请求或隐藏角标。加载/刷新失败 MUST 用 toast，禁止在页面正文插红色错误段。（PRD F-ACC-03）

#### Scenario: Shows real unread count

- **WHEN** 当前用户有 N>0 条未读通知
- **THEN** 顶栏铃铛角标反映 N（或等价可读提示）

#### Scenario: Zero unread hides fake badge

- **WHEN** 未读数为 0
- **THEN** 不再显示硬编码的「2」之类假角标

### Requirement: Notification panel list and read actions

用户打开通知入口后 MUST 能看到自己的通知列表（标题、时间；可读未读区分）。MUST 能将全部未读标为已读。点击一条未读 MUST 将其标为已读（失败 toast）。空列表 MUST 有 muted 空态文案。（PRD F-ACC-03）

#### Scenario: Open panel lists notifications

- **WHEN** 用户打开通知面板且存在通知
- **THEN** 列表展示属于该用户的条目

#### Scenario: Mark all read from UI

- **WHEN** 用户触发「全部已读」且成功
- **THEN** 未读角标更新为 0（或隐藏），列表反映已读态

### Requirement: Deep-link navigation from notification

点击通知时，若 `payload` 含可用的 `spaceId`+`pageId`（或约定的 `href`），客户端 MUST 导航到对应空间/页面；若缺少深链信息，MUST 仍完成已读（若适用）且不崩溃（可仅关闭面板）。（PRD F-NTF-01）

#### Scenario: Navigate to page from payload

- **WHEN** 用户点击含 `spaceId` 与 `pageId` 的通知
- **THEN** 应用进入该空间并打开该页（或等价路由）
