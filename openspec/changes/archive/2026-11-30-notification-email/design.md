# Design

## Context

见 `proposal.md`。现状：`createNotification` 同步 insert；`mailer.ts` 已支持 `log|smtp`；Redis 在 Compose；偏好 API 已就绪。TECH_SELECTION：BullMQ 或轻量 Redis 队列。

## Goals / Non-Goals

**Goals:**

- 落库后异步邮件扇出；尊重偏好与已验证邮箱
- 工人可独立启动；失败有限重试；本地 `log` 可测
- 邮件正文隐私克制

**Non-Goals:**

- Push 渠道、免打扰、新 HTTP API、Web UI

## Decisions

1. **队列：BullMQ + Redis**  
   - 与 TECH_SELECTION 一致；jobs 带 `notificationId`（或精简字段副本），工人再读库拼邮件。  
   - 备选：自研 `LPUSH/BRPOP`——重试/延迟更弱，MVP 不选。

2. **挂钩点：`createNotification` 成功后 fire-and-forget enqueue**  
   - `safeCreateNotification` 路径自然覆盖；enqueue 自身 try/catch，失败只打日志。  
   - 不改评论路由；不把 SMTP 放进请求路径。

3. **门控顺序**：已验证邮箱 → 偏好 `email`（无行=true）→ 类型 ∈ `{mention, comment_reply}`（`system`/`page_commented` 本变更不邮）。

4. **进程模型**：`pnpm`/`tsx` 脚本 `services/api` worker 入口；dev 可用 `pnpm start` 旁挂或文档说明另开终端。API 进程只 produce。

5. **重试**：BullMQ 默认退避（如 3–5 次）；耗尽 → failed 队列 + error log。无投递状态表（MVP）。

6. **正文**：subject=title；text/html = 短 body + `WEB_ORIGIN` 深链（`/spaces/:id?page=`）；截断复用 `truncateBody`。

7. **复用 `sendMail`**：不新开 Resend SDK；密钥仍 `SMTP_*` / `AUTH_EMAIL_DRIVER`。

## Risks / Trade-offs

- **[Risk] Redis 宕机** → 入队失败仅日志；站内仍可用；OPS 强调 Redis 健康。  
- **[Risk] 工人未启动** → 作业堆积；文档与 `pnpm start` 提示。  
- **[Risk] 重复邮件** → jobId 可用 `notificationId` 幂等；at-least-once 可接受。  
- **[Trade-off] 无投递审计表** → 排障靠日志/BullMQ；二期再加。

## Migration Plan

- 无 DB 迁移。加依赖 `bullmq` + `ioredis`（若尚未）。  
- `.env.example` 确认 `REDIS_URL`；OPS 补 worker 命令。  
- 回滚：停工人 + 去掉 enqueue 调用即可，站内不受影响。

## Open Questions

- （无）dev 是否默认自动起工人：实现时优先「文档 + 可选脚本」，不阻塞 apply。
