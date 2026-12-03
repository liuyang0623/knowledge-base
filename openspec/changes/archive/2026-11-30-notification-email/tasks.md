# Tasks

## 1. 队列与入队

- [x] 1.1 引入 BullMQ（+ Redis 客户端）；定义邮件队列与 job payload（含 `notificationId`）；可用 jobId 幂等。验证：模块可编译、连 `REDIS_URL`
- [x] 1.2 `createNotification` 成功后按门控（已验证邮箱、偏好 email、类型 mention/comment_reply）fire-and-forget 入队；失败只打日志。验证：单元/integration 覆盖开/关偏好与未验证邮箱

## 2. 工人与投递

- [x] 2.1 Worker 入口：消费作业 → 读通知/用户 → 拼隐私克制正文 → `sendMail`；配置有限重试。验证：`AUTH_EMAIL_DRIVER=log` 下作业可完成；模拟失败可重试
- [x] 2.2 package 脚本 / OPS：如何启动工人；`.env.example` 确认 `REDIS_URL`。验证：文档命令可跟跑

## 3. 文档与回归

- [x] 3.1 更新 TECH_DESIGN §通知邮件扇出、TASKS T-82 状态、必要时 OPS；跑相关 integration / typecheck。验证：测试通过、文档与实现一致

## Workflow follow-up

- apply 完成后归档 `notification-email`，同步 `openspec/specs/notification-email/` 并更新 `notifications` 主规格
- 下一任务（主链）：**T-100** `page-versions-snapshot` 或并行 **T-70**（见 TASKS 主链表）
