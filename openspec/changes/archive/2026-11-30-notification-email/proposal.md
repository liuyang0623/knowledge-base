# Proposal

## Why

站内通知与偏好已就绪（T-80/T-81/T-92），但 @/评论回复尚无法按偏好走邮件。需接 Redis 队列 + SMTP 适配器，异步投递并失败重试，满足 F-NTF-02 / NF-07/08。

## What Changes

- `createNotification` 落库后：按用户邮件偏好（空行当 true）与已验证邮箱，向 Redis 入队邮件作业；不阻断站内写入
- Redis 工人：消费作业 → 调用既有 `sendMail`（`AUTH_EMAIL_DRIVER=log|smtp`）；失败重试（有限次数）；正文隐私（标题 + 短摘要/深链，不贴完整机密段落）
- 本地/CI：`log` 驱动可测；生产配 `SMTP_*`
- OPS / TECH_DESIGN 回写队列与工人启动方式

## Non-goals

- Web Push / App Push（T-110 / 二期）
- 免打扰 / 频控（T-203）
- 改评论/@ 业务触发语义（仍只调通知中心）
- 用户侧新 UI（设置页已有邮件开关）
- SSE / 实时推送

## PRD 覆盖

- **F-NTF-02** 邮件渠道：@与评论回复可发邮件
- **NF-07** 通知时效（异步队列目标）
- **NF-08** 通知隐私（邮件正文克制）

## Capabilities

### New Capabilities

- `notification-email`: 通知邮件入队、工人投递、重试与偏好门控

### Modified Capabilities

- `notifications`: 落库后允许邮件扇出入队（取消「本能力禁止发邮件」的 MVP 限制表述）

## Impact

- **services/api**：队列客户端、worker 进程/脚本、`createNotification` 挂钩；复用 `mailer.ts`
- **Redis**（Compose 已有）；依赖 BullMQ 或等价
- **docs**：TECH_DESIGN / OPS；Web 无新 UI
