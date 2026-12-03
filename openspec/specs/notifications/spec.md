# notifications Specification

## Purpose

统一站内通知落库与用户侧列表/未读/已读 API，为邮件扇出与评论/@ 触发提供中心能力。（PRD F-NTF-01、F-ACC-03）

## Requirements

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

### Requirement: List notifications and unread count

已登录用户 MUST 能列出**自己的**通知（按时间倒序，分页或 limit），并获取未读数量。MUST NOT 列出他人通知。未登录 MUST 拒绝（401）。（PRD F-NTF-01、F-ACC-03）

#### Scenario: Owner lists newest first

- **WHEN** 用户有多条通知
- **THEN** 列表按 `createdAt` 降序返回属于该用户的记录

#### Scenario: Unread count

- **WHEN** 用户有 N 条 `readAt` 为空的通知
- **THEN** 未读数接口（或列表伴随字段）报告 N

#### Scenario: Cannot read others

- **WHEN** 用户 A 请求通知列表
- **THEN** 结果不含用户 B 的通知

### Requirement: Mark notifications read

已登录用户 MUST 能将自己的单条通知标为已读（设 `readAt`），以及将自己全部未读标为已读。对已读再标 MUST 幂等成功。标读他人通知 MUST 失败（404 或 403，实现选定并在 TECH_DESIGN 写明）。（PRD F-NTF-01、F-ACC-03）

#### Scenario: Mark one read

- **WHEN** 用户对自己的未读通知调用已读
- **THEN** 该条 `readAt` 非空，未读数减一

#### Scenario: Mark all read

- **WHEN** 用户调用全部已读
- **THEN** 其所有未读变为已读，未读数为 0

#### Scenario: Idempotent re-read

- **WHEN** 用户对已读通知再次标已读
- **THEN** 请求成功且 `readAt` 保持已读语义
