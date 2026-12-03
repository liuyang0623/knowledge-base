# Spec Delta: notification-email

## Purpose

将已落库的站内通知按用户邮件偏好异步投递到 SMTP（或 log 驱动），含入队、工人重试与隐私克制正文，不阻断业务写路径。（PRD F-NTF-02、NF-07/08）

## ADDED Requirements

### Requirement: Enqueue email after in-app persist

系统在成功写入站内通知后 MUST 尝试为该通知入队邮件作业。入队 MUST 在下列条件同时满足时发生：接收用户已验证邮箱；邮件偏好开启（无偏好行视为开启）；通知类型为产品约定的可邮类型（至少含 `mention`、`comment_reply`）。入队失败 MUST NOT 回滚站内通知，MUST NOT 使评论/页面写失败。（PRD F-NTF-02）

#### Scenario: Mention with email on

- **WHEN** 用户 A 被 @ 且其 `email` 偏好为 true 且邮箱已验证
- **THEN** 站内通知落库后存在对应邮件作业（或等价可观测入队）

#### Scenario: Email preference off

- **WHEN** 用户关闭邮件偏好后收到 `comment_reply`
- **THEN** 站内通知仍落库，且 MUST NOT 入队邮件

#### Scenario: Unverified email

- **WHEN** 接收用户 `emailVerifiedAt` 为空
- **THEN** MUST NOT 入队邮件；站内通知仍存在

### Requirement: Worker delivers with retry

系统 MUST 提供基于 Redis 的工人进程（或同进程 worker）消费邮件作业，调用邮件适配器发送。发送失败 MUST 按有限次数重试（实现选定退避策略并写 TECH/OPS）。耗尽重试后 MUST 记录失败日志，MUST NOT 阻塞后续作业。（PRD F-NTF-02、NF-07）

#### Scenario: Transient SMTP failure retries

- **WHEN** 首次发送抛出可重试错误
- **THEN** 工人在配置次数内再次尝试发送

#### Scenario: Log driver in local/CI

- **WHEN** `AUTH_EMAIL_DRIVER=log`
- **THEN** 工人「发送」写入日志（或不抛错完成），integration/手工可验证作业被处理

### Requirement: Email body privacy

邮件正文 MUST 克制：以通知标题与短摘要/深链为主，MUST NOT 粘贴完整页面或评论机密长文。（PRD NF-08）

#### Scenario: Long comment body truncated

- **WHEN** 评论原文很长触发 mention 邮件
- **THEN** 邮件中评论摘录被截断或不含全文
