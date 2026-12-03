# Design
## Context
- 通知管线（T-80/T-82）：`createNotification` 同步写 `notifications`，成功后 `safeEnqueueNotificationEmail` 入队 BullMQ `notification-email`；邮件工人 `worker-notification-email.ts` 消费。`REDIS_URL` 为空或入队失败只打日志。
- 偏好表 `notification_preferences.web_push` 已存在（默认 false），`PATCH` 的 Zod schema 为 `strict`，只接受 `email` / `inApp`。
- 会话：`sessions(id, user_id, token_hash, expires_at)`；登出删除会话行；**过期会话只在下次被使用时懒删除**，因此表中可能残留过期会话。`requireUser` 只返回 `User`，拿不到会话 id。
- Web：Next 16；`public/` 下无 Service Worker；通知设置页 `/settings/notifications`。站内通知的跳转规则在 `apps/web/src/lib/notifications.ts`（`notificationDeepLink`）。
- Next 16 的 PWA 指南示例在 Server Action 中直接调用 `web-push`；本项目通知统一由 `services/api` 扇出，**发送放在 API 工人中**，Next 只负责 Service Worker 与订阅。Service Worker 的响应头沿用该指南。
## Decisions
### 1. 数据模型
```prisma
model PushDevice {
  id         String    @id @default(uuid()) @db.Uuid
  userId     String    @map("user_id") @db.Uuid
  sessionId  String    @map("session_id") @db.Uuid
  platform   String    // web（T-200 起：ios / android）
  provider   String    // webpush（T-201 起：apns / fcm / …）
  token      String    // Web Push：订阅 endpoint
  keys       Json?     // Web Push：{ p256dh, auth }
  userAgent  String?   @map("user_agent") // 设备列表展示用，截断 200
  createdAt  DateTime  @default(now()) @map("created_at")
  lastSeenAt DateTime  @default(now()) @map("last_seen_at")
  disabledAt DateTime? @map("disabled_at")
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@unique([provider, token])
  @@index([userId])
  @@map("push_devices")
}

model NotificationDelivery {
  id             String    @id @default(uuid()) @db.Uuid
  notificationId String    @map("notification_id") @db.Uuid
  channel        String    // web_push（之后：app_push、email）
  deviceId       String?   @map("device_id") @db.Uuid // 设备删除后置空，保留记录
  status         String    // sent | skipped | failed
  reason         String?   // invalid_subscription | session_expired | pref_off | error:<code>
  attempts       Int       @default(1)
  createdAt      DateTime  @default(now()) @map("created_at")
  notification Notification @relation(fields: [notificationId], references: [id], onDelete: Cascade)
  device       PushDevice?  @relation(fields: [deviceId], references: [id], onDelete: SetNull)
  @@index([notificationId])
  @@index([channel, status, createdAt])
  @@map("notification_deliveries")
}
```
- **绑定会话**：登出 → 会话删除 → 设备级联删除，客户端无需在登出时额外调接口（可能已断网）。过期会话残留问题由工人在发送前检查 `session.expiresAt` 解决：过期即删除该设备并记 `skipped(session_expired)`。
- **`@@unique([provider, token])`**：同一浏览器换账号登录后再次注册，按 `(provider, token)` upsert 改绑到新用户与新会话，旧账号不会再推到这个浏览器。
- **投递记录**：每台设备每条通知一行；`attempts` 为 BullMQ 的尝试次数。用于排查「没收到」与计算投递时延（`created_at - notifications.created_at`）。本变更不做定期清理。
### 2. 接口
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/push/config` | 需登录；`{ webPush: { vapidPublicKey } }`，未配置 VAPID 时 `{ webPush: null }` |
| POST | `/push/devices` | 需登录；`{ platform: "web", provider: "webpush", token, keys: { p256dh, auth } }`；upsert 并绑定当前用户与**当前会话**；返回 `{ device }` |
| GET | `/push/devices` | 本人设备列表（不含 `keys`） |
| DELETE | `/push/devices/:id` | 本人设备 → 204；他人或已不存在 → 404（服务端无法区分二者；前端退订时把 404 视为已完成） |
| PATCH | `/notifications/preferences` | 扩展：`webPush: boolean` |

- 公开设备字段：`{ id, platform, provider, userAgent, createdAt, lastSeenAt, disabled }`，**不返回** `token` 与 `keys`（endpoint 本身可用于向该浏览器推送，属于敏感值）。
- `token` 校验（防 SSRF：服务端会向这个地址发请求）：必须 `https:`，主机须匹配白名单：`fcm.googleapis.com`、`updates.push.services.mozilla.com`、`web.push.apple.com`、`*.notify.windows.com`；长度 ≤ 2048。`keys.p256dh` / `keys.auth` 为 base64url，长度上限分别 128 / 64。
- `requireUser` 旁新增 `requireSession(request)` 返回 `{ user, session }`，设备注册使用。
### 3. 扇出与投递
```text
createNotification(row)
  → fanOutNotification(row, log)            // 新入口，替代直接调用 safeEnqueueNotificationEmail
       ├── safeEnqueueNotificationEmail(...) // 原样保留
       └── safeEnqueueNotificationPush(...)
             门控：type ∈ PUSH_NOTIFICATION_TYPES ∧ 偏好 webPush=true ∧ 存在未停用设备
             入队 notification-push { notificationId }，jobId = push-{notificationId}（幂等）
worker-notification-push
  → processNotificationPushJob(notificationId)
       重新读取通知、偏好与设备（入队后用户可能已关闭）
       偏好已关 → 不发（无设备行时不写记录）
       对每台未停用设备：
         会话过期 → 删除设备，delivery skipped(session_expired)
         发送 → 成功：sent；404/410：设备 disabledAt，skipped(invalid_subscription)
               其他错误：failed(error:<status>) 并抛出，交给 BullMQ 重试（5 次，指数退避）
```
- **推送的通知类型**：`mention`、`comment_reply`，与邮件一致；`page_commented` 不推送（T-93 已定为只站内，避免作者被大量打扰）。常量 `PUSH_NOTIFICATION_TYPES` 放在 shared，后续 App Push 共用。
- **重试的幂等**：单次 job 内已 `sent` 的设备在重试时跳过（按 `notification_deliveries` 中该设备是否已有 `sent` 判断），避免重复弹通知。
- **测试开关**：`NOTIFICATION_PUSH_DISABLED=1` 跳过入队（同邮件的 `NOTIFICATION_EMAIL_DISABLED`）。
- **发送器接口**（`lib/push/`），为 T-201 预留：
  ```ts
  type PushMessage = { title: string; body: string; href: string; tag: string };
  type PushSendResult =
    | { ok: true }
    | { ok: false; invalidSubscription: boolean; retryable: boolean; error: string };
  interface PushSender {
    readonly provider: "webpush";
    readonly configured: boolean;
    send(device: PushDeviceRow, message: PushMessage): Promise<PushSendResult>;
  }
  ```
  测试通过 `setPushSenderForTests()` 注入内存实现，不访问真实推送服务。
### 4. 推送内容
- `title`：通知标题（如「张三 在评论中提及了你」）。
- `body`：`「{页面标题≤40}」{评论摘要≤60}`；比邮件更短（NF-08），只取通知已有的 `body`，不读正文。
- `href`：站内路径，规则与站内通知相同。`notificationDeepLink(payload)` 从 `apps/web/src/lib/notifications.ts` 移到 `packages/shared`，Web 菜单、首页与 API 工人共用。
- `tag`：`page:{pageId}`，同一页面的通知在系统通知栏中替换显示，不堆叠。
- 整个 payload 远小于 Web Push 的 4 KB 上限。
### 5. Service Worker（`apps/web/public/sw.js`）
- `push`：解析 JSON，`showNotification(title, { body, tag, data: { href }, icon: "/favicon.ico" })`。
- `notificationclick`：关闭通知；`href` 必须解析为与 `self.location.origin` 同源，否则改为 `/`；优先聚焦已打开的同源标签页并 `navigate(href)`，没有则 `clients.openWindow(href)`。
- `pushsubscriptionchange`：浏览器轮换订阅时，用新订阅重新调用 `POST /push/devices`（同源请求自动携带 Cookie）。
- 不做离线缓存，不拦截 `fetch`。
- `next.config.ts` 为 `/sw.js` 设置响应头（沿用 Next 16 PWA 指南）：`Content-Type: application/javascript; charset=utf-8`、`Cache-Control: no-cache, no-store, must-revalidate`、`Content-Security-Policy: default-src 'self'; script-src 'self'`。
### 6. 设置页交互
`/settings/notifications` 新增「浏览器通知」一行：
- **偏好 `webPush`** 是用户级总开关（所有浏览器）；**设备订阅**是每个浏览器各自的。
- 打开开关：检查支持 → `Notification.requestPermission()` → 注册 `sw.js`（`scope: "/"`, `updateViaCache: "none"`）→ `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `POST /push/devices` → `PATCH webPush=true`。
  - 用户拒绝授权：不改偏好，toast「已拒绝通知权限，可在浏览器设置中重新允许」。
- 关闭开关：`PATCH webPush=false`（所有浏览器停止推送）；同时退订本浏览器并 `DELETE` 本设备。
- 偏好已开但本浏览器未订阅（如在另一台电脑开启过）：显示「在此浏览器开启」按钮，只做订阅与注册。
- 不支持时显示原因并禁用：无 `serviceWorker` / `PushManager`；Capacitor 原生壳（`window.Capacitor?.isNativePlatform?.()`）；`GET /push/config` 返回 `webPush: null`；权限已被永久拒绝（`Notification.permission === "denied"`）。
- 判断「本浏览器已订阅」：`pushManager.getSubscription()` 有值，**且**注册时返回的设备 id（存于 `localStorage`）出现在 `GET /push/devices` 的列表中。设备列表不返回 endpoint，所以用设备 id 比对；换账号或设备被停用后 id 不在列表里，页面会提示重新开启。
### 7. 配置与运维
- 环境变量：`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`（`mailto:` 或 `https:` 联系地址）。生成：`npx web-push generate-vapid-keys`。只写入 `.env.example` 占位，不提交真实值。
- 公钥通过 `GET /push/config` 下发，不使用 `NEXT_PUBLIC_*`：Web 无需因换密钥而重新构建，且 API 与前端用同一份配置。
- 工人：`pnpm --filter @kb/api worker:notification-push`；生产 `start:worker:notification-push`。根 `package.json` 增加 `dev:worker:notification-push`。
- 生产必须 HTTPS；本地 `http://localhost` 在 Chrome / Edge / Firefox 中属于安全上下文可直接测试，Safari 需 `next dev --experimental-https`。
## Risks
| 风险 | 缓解 |
|---|---|
| 订阅 endpoint 被伪造为内网地址（SSRF） | 主机白名单 + 仅 https；不跟随重定向（`web-push` 默认不跟随） |
| 同一浏览器多账号 | `(provider, token)` 唯一，后注册者改绑 |
| 登出后仍推送 | 设备随会话级联删除；工人发送前再查会话是否过期 |
| 用户在入队后关闭推送 | 工人发送前重新读取偏好 |
| 重试导致重复弹窗 | 已 `sent` 的设备在重试时跳过；`tag` 也会让同页通知替换显示 |
| iOS Safari 仅主屏应用支持 | 不支持时显示说明，不影响站内与邮件 |
| `prisma migrate dev` 误提议删除 `pages_search_text_trgm_idx` | 生成后删掉该句（OPS §4.3） |
## Rollback
回滚代码；迁移 down：删除 `notification_deliveries`、`push_devices`。偏好表 `web_push` 列早已存在，不受影响；浏览器端残留的订阅不会再收到推送（服务端已无设备记录）。
