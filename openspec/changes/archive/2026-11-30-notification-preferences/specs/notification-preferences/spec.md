# Spec Delta: notification-preferences

## Purpose

允许用户查看与更新通知渠道偏好：站内通知常开，邮件可开关，供设置页与后续邮件扇出使用。（PRD F-NTF-03）

## ADDED Requirements

### Requirement: Get notification preferences

已登录用户 MUST 能获取自己的通知偏好。若尚无偏好行，系统 MUST 返回默认值：`inApp=true`、`email=true`，其余渠道按产品默认（建议 push 类为 false）。未登录 MUST 拒绝（401）。MUST NOT 返回他人偏好。（PRD F-NTF-03）

#### Scenario: Defaults when no row

- **WHEN** 用户从未保存过偏好并请求 GET
- **THEN** 响应含 `inApp=true` 与 `email=true`（或实现文档约定的等价默认）

#### Scenario: Returns saved prefs

- **WHEN** 用户已保存 `email=false`
- **THEN** GET 返回 `email=false` 且 `inApp=true`

### Requirement: Update notification preferences

已登录用户 MUST 能更新自己的可写偏好字段。`inApp` MUST 保持为开启（常开）：请求关闭时 MUST 拒绝或强制保持 true（实现选定并写 TECH）。`email` MUST 可设为 true/false。更新 MUST upsert。失败反馈对 Web 用 toast。（PRD F-NTF-03）

#### Scenario: Toggle email off

- **WHEN** 用户 PATCH `email=false`
- **THEN** 随后 GET 为 `email=false`，站内列表行为不变

#### Scenario: Cannot disable in-app

- **WHEN** 用户尝试将 `inApp` 设为 false
- **THEN** 请求失败或结果仍为 `inApp=true`

### Requirement: Preferences settings UI

Web MUST 提供入口查看并修改邮件通知开关，并标明站内通知始终开启。加载/保存失败 MUST toast，禁止正文红字错误段。桌面与移动共用该 Web UI。（PRD F-NTF-03）

#### Scenario: User toggles email in settings

- **WHEN** 用户在设置中关闭邮件通知并保存成功
- **THEN** 再次打开设置仍显示邮件关闭
