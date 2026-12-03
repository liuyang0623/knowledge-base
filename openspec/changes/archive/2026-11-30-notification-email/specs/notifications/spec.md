# Spec Delta: notifications

## MODIFIED Requirements

### Requirement: Persist in-app notification records

系统 MUST 提供服务端能力，将通知事件写入 `notifications`：至少含接收用户、`type`、`title`、可选 `body`、JSON `payload`（深链相关字段，如 `spaceId` / `pageId` / `commentId` 或约定的 `href`）、创建时间；初始 `readAt` 为空表示未读。写入 MUST 仅面向已存在的用户；业务模块 MUST 通过该中心能力写入，不得在评论等模块内直接插库绕过。落库成功后，系统 MAY 按渠道适配器入队邮件等异步投递（见 `notification-email`）；站内写入路径本身 MUST NOT 同步调用外部 SMTP 阻塞调用方。（PRD F-NTF-01、F-NTF-02）

#### Scenario: Emit creates unread row

- **WHEN** 服务为用户 U 写入一条 type=`mention`（或其它约定类型）的通知
- **THEN** U 的通知列表中出现该条且 `readAt` 为空

#### Scenario: Payload carries deep-link fields

- **WHEN** 写入时 payload 含 `spaceId` 与 `pageId`
- **THEN** 列表/详情返回的 payload 保留这些字段供客户端跳转

#### Scenario: Persist does not block on SMTP

- **WHEN** 邮件工人或 SMTP 暂不可用
- **THEN** 站内通知仍成功落库；邮件侧失败由队列重试处理
