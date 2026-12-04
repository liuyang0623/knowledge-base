# notification-preferences Specification

## Purpose

允许用户查看与更新通知渠道偏好：站内通知常开，邮件可开关，供设置页与后续邮件扇出使用。（PRD F-NTF-03）

## Requirements

### Requirement: Get notification preferences

已登录用户 MUST 能获取自己的通知偏好。若尚无偏好行，系统 MUST 返回默认值：`inApp=true`、`email=true`，其余渠道按产品默认（建议 push 类为 false）。未登录 MUST 拒绝（401）。MUST NOT 返回他人偏好。（PRD F-NTF-03）

#### Scenario: Defaults when no row

- **WHEN** 用户从未保存过偏好并请求 GET
- **THEN** 响应含 `inApp=true` 与 `email=true`（或实现文档约定的等价默认）

#### Scenario: Returns saved prefs

- **WHEN** 用户已保存 `email=false`
- **THEN** GET 返回 `email=false` 且 `inApp=true`

### Requirement: Update notification preferences
已登录用户 MUST 能更新自己的可写偏好字段。`inApp` MUST 保持为开启（常开）：请求关闭时 MUST 拒绝或强制保持 true（实现选定并写 TECH）。`email` MUST 可设为 true/false。`webPush` MUST 可设为 true/false，作为该用户所有浏览器的推送总开关。更新 MUST upsert。失败反馈对 Web 用 toast。（PRD F-NTF-03、F-NTF-04）
#### Scenario: Toggle email off
- **WHEN** 用户 PATCH `email=false`
- **THEN** 随后 GET 为 `email=false`，站内列表行为不变
#### Scenario: Cannot disable in-app
- **WHEN** 用户尝试将 `inApp` 设为 false
- **THEN** 请求失败或结果仍为 `inApp=true`
#### Scenario: Toggle web push
- **WHEN** 用户 PATCH `webPush=true`，随后 PATCH `webPush=false`
- **THEN** GET 依次返回 `webPush=true` 与 `webPush=false`，`email` 不受影响
### Requirement: Preferences settings UI
Web MUST 提供入口查看并修改邮件通知开关，并标明站内通知始终开启。Web MUST 提供「浏览器通知」开关：开启时 MUST 先请求浏览器通知权限并在本浏览器完成订阅与设备注册，再开启 `webPush`；用户拒绝权限时 MUST NOT 改变偏好并以 toast 说明；关闭时 MUST 关闭 `webPush` 并注销本浏览器的设备。偏好已开启但本浏览器未订阅时，MUST 提供「在此浏览器开启」入口。在不支持的环境（无 Service Worker 或 Push API、移动原生壳、服务端未配置、权限已被永久拒绝）MUST 显示原因并禁用该开关。加载/保存失败 MUST toast，禁止正文红字错误段。桌面与移动共用该 Web UI。（PRD F-NTF-03、F-NTF-04）
#### Scenario: User toggles email in settings
- **WHEN** 用户在设置中关闭邮件通知并保存成功
- **THEN** 再次打开设置仍显示邮件关闭
#### Scenario: Enable browser notifications
- **WHEN** 用户打开「浏览器通知」并允许权限
- **THEN** 本浏览器完成订阅，偏好 `webPush` 为开启，开关显示为开
#### Scenario: Permission denied
- **WHEN** 用户打开开关但在浏览器弹窗中拒绝
- **THEN** 偏好不变，开关保持关闭，出现说明 toast
#### Scenario: Unsupported environment
- **WHEN** 在移动原生壳中或服务端未配置推送时打开设置页
- **THEN** 「浏览器通知」显示不支持原因且不可操作
