# 第 2 期技术设计（Phase 2）

| 项 | 内容 |
|---|---|
| 版本 | v0.1（草案，待评审） |
| 日期 | 2026-12-03 |
| 依据 | [PRD](./PRD.md) §4.2、§5.6、§8；[TECH_SELECTION](./TECH_SELECTION.md) §6、§9；一期现状见 [TECH_DESIGN](./TECH_DESIGN.md) |
| 前提 | 一期（`docs/TASKS.md` Phase 0–7 及补充任务）已全部完成并归档到 `openspec/changes/archive/` |
| 范围 | 二期所有重点功能的技术方案：数据模型、接口、流程、前端改动、方案取舍、风险与验收 |

本文是**方向性设计**。每个功能进入开发前，仍按 OpenSpec 流程写 proposal / spec / tasks，以 change 中的 design 为最终依据；落地后把定稿内容回写 `TECH_DESIGN.md`。

---

## 0. 二期范围与优先级

| # | 功能 | PRD | 优先级 | 本文章节 | 外部依赖 |
|---|---|---|---|---|---|
| 1 | App Push（iOS / Android）+ 设备 Token | F-NTF-05/06、F-PUSH-01~05、F-MOB-03 | **P0** | §2 | Apple 开发者账号、FCM 项目或国内推送服务商 |
| 2 | 免打扰时段、推送频控与合并 | F-NTF-07/08 | P1 | §2.7 | — |
| 3 | Web Push（浏览器通知） | F-NTF-04 | P1 | §2.8 | HTTPS 域名 |
| 4 | 实时协同编辑（光标 / 选区） | §4.2、NF-05 | P1 | §3 | 新增常驻 WebSocket 服务 |
| 5 | 选区评论 | §4.2 | P1 | §4 | 依赖 §3 的文档模型约定 |
| 6 | 页面分享外链、公开阅读 | §4.2 | P1 | §5 | — |
| 7 | 标签体系；首页「常用 / 待更新」 | §4.2 | P2 | §6 | — |
| 8 | 模板中心 | §4.2 | P2 | §7 | — |
| 9 | 附件 | §4.2 | P2 | §8 | 对象存储（已有） |
| 10 | 更细页面权限；水印（可选） | §4.2 | P2 | §9 | — |
| 11 | 搜索升级（Meilisearch，评估） | TECH_SELECTION §4.5、T-304 | P2 | §10 | Meilisearch 服务 |

建议实施顺序见 §12。

---

## 1. 横切约定（所有二期功能共用）

### 1.1 一期留下的约束

- **鉴权**：空间角色 `admin|editor|viewer` 在 API 校验；非成员访问空间资源返回 404。二期新增的任何读路径（公开分享、协同连接、推送内容）都必须复用或显式替代这套判定。
- **通知管线**：业务只调用 `createNotification` / `safeCreateNotification` 写站内记录；外发渠道在记录落库后异步扇出（`lib/notification-email.ts` + BullMQ 队列 `notification-email`）。App Push / Web Push 按同一模式加渠道，不在业务代码里直接调 SDK。
- **文档模型**：正文以 Tiptap JSON（`pages.content_json`）为准；派生数据（`search_text`、`page_links`、版本快照、正文 @ 通知）都在 `PATCH /pages/:id` 的保存路径上产生。实时协同（§3）改变了「谁来写 `content_json`」，必须保证这些派生逻辑仍然执行一次。
- **迁移**：`prisma migrate dev` 每次都会误提议删除手写索引 `pages_search_text_trgm_idx`，生成迁移后必须删掉这一句（见 OPS §4.3）。
- **版本**：同一用户 10 分钟内的正文保存合并为一个版本，每页保留 50 个（T-103）。协同编辑下「操作者」语义需要重新定义（§3.6）。

### 1.2 新增的基础设施

| 组件 | 用途 | 部署 |
|---|---|---|
| `services/collab` | Hocuspocus（Yjs WebSocket）服务，§3 | Compose 新服务；反向代理 `/collab` 升级 WebSocket |
| 推送工人 | 消费 `notification-push` 队列，§2 | 与邮件工人同进程或独立进程（`worker:notification-push`） |
| Meilisearch（可选） | §10 | Compose 新服务 |

### 1.3 功能开关

二期功能默认按环境变量开启，未配置时降级而不是报错（与一期 S3 / SMTP / GitHub OAuth 的做法一致）：

| 变量 | 未配置时的行为 |
|---|---|
| `APNS_*`、`FCM_*`、`JPUSH_*` | 对应 Push 提供方不发送；站内与邮件不受影响 |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | 前端不显示「开启浏览器通知」 |
| `COLLAB_URL` | 编辑器退回一期的单人自动保存模式 |
| `MEILI_URL` | 搜索继续走 PostgreSQL |

### 1.4 安全复查清单（每个二期 change 都要过）

1. 新的读路径是否会泄露非成员数据（含公开分享、推送正文、协同广播）
2. 新的写路径是否在服务端校验角色
3. 新增对外内容（推送、邮件、公开页）是否遵守 NF-08（不发完整机密段落）
4. 新增上传类型是否会被浏览器内联执行（HTML / SVG）
5. 结论写入 `docs/SECURITY.md`

---

## 2. App Push 与通知渠道扩展（P0）

### 2.1 目标

- iOS 经 APNs、Android 经 FCM（或国内服务商）收到 @、评论回复、页面被评论的系统通知（F-NTF-05、F-PUSH-01/02）
- 点击通知打开 App 内对应页面（F-PUSH-04）
- 用户可在设置中单独关闭 App Push；未授权或无 Token 时不影响站内与邮件（F-NTF-03、F-PUSH-05）
- 登出后该设备不再收到推送（F-NTF-06）
- 外发 P95 < 60s（NF-07），正文不含完整机密内容（NF-08）

### 2.2 现状

- `notification_preferences` 已有 `app_push`、`web_push` 两列（默认 `false`），接口只开放了 `email`。
- `NOTIFICATION_TYPES`：`mention`、`comment_reply`、`page_commented`、`system`。
- 移动壳：Capacitor 7（`apps/mobile`），`server.url` 指向 Web；未安装任何推送插件。
- 会话：`sessions(id, user_id, token_hash, expires_at)`；登出删除会话行。

### 2.3 数据模型

```prisma
model PushDevice {
  id          String   @id @default(uuid()) @db.Uuid
  userId      String   @map("user_id") @db.Uuid
  /// 绑定到注册时的登录会话：登出或会话过期删除会话 → 设备行级联删除
  sessionId   String   @map("session_id") @db.Uuid
  platform    String   /// ios | android | web
  provider    String   /// apns | fcm | jpush | webpush
  token       String   /// APNs device token / FCM token / Web Push endpoint
  /// Web Push 专用：{ p256dh, auth }
  keys        Json?
  appVersion  String?  @map("app_version")
  locale      String?
  createdAt   DateTime @default(now()) @map("created_at")
  lastSeenAt  DateTime @default(now()) @map("last_seen_at")
  disabledAt  DateTime? @map("disabled_at") /// 提供方返回无效 Token 时置位

  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  session Session @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@unique([provider, token])
  @@index([userId])
  @@map("push_devices")
}

model NotificationDelivery {
  id             String    @id @default(uuid()) @db.Uuid
  notificationId String    @map("notification_id") @db.Uuid
  channel        String    /// email | app_push | web_push
  deviceId       String?   @map("device_id") @db.Uuid
  status         String    /// queued | sent | skipped | failed
  reason         String?   /// skipped / failed 原因（quiet_hours、pref_off、invalid_token…）
  attempts       Int       @default(0)
  queuedAt       DateTime  @default(now()) @map("queued_at")
  sentAt         DateTime? @map("sent_at")

  notification Notification @relation(fields: [notificationId], references: [id], onDelete: Cascade)

  @@index([notificationId])
  @@index([channel, status, queuedAt])
  @@map("notification_deliveries")
}
```

设计要点：

- **设备绑定会话**：这是实现「登出后不再推送」最简单可靠的办法，不需要客户端在登出时额外调用接口（客户端可能已无网络）。代价是会话过期也会停推送，这与「已登出」的产品语义一致。
- **`@@unique([provider, token])`**：同一台设备换账号登录时，注册接口按 `(provider, token)` upsert，把行改绑到新用户与新会话，避免旧账号继续收到推送。
- **`notification_deliveries`**：一期邮件没有投递记录，二期统一补上。用途：计算 NF-07 的 P95（`sent_at - notifications.created_at`）、排查「没收到」、频控合并时查询窗口内已发记录。保留 30 天，按日清理。

### 2.4 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/push/devices` | `{ platform, provider, token, keys?, appVersion?, locale? }`；按 `(provider, token)` upsert 并绑定当前用户与会话；返回 `{ device }` |
| DELETE | `/push/devices/:id` | 本人设备注销（关闭系统通知权限、App 内关闭时调用） |
| GET | `/push/devices` | 本人设备列表（设置页显示「已在 N 台设备开启」） |
| PATCH | `/notifications/preferences` | 扩展：`appPush`、`webPush`、`quietHours`（§2.7） |

校验：`token` 长度上限（APNs 64 位十六进制；FCM ≤ 4096；Web Push endpoint 必须是 `https://` 且主机在常见推送服务白名单内，防止把服务端变成 SSRF 跳板）。

### 2.5 投递流程

```text
业务事件（评论 / @）
  → createNotification()          站内记录（同步）
  → fanOutNotification(row)       新：统一扇出入口，替代 safeEnqueueNotificationEmail
       ├── email 渠道：沿用 T-82 的判定与队列
       └── push 渠道：
             1. 类型是否允许外发（mention / comment_reply / page_commented 可配置）
             2. 偏好 appPush / webPush 是否开启
             3. 用户是否有有效设备
             4. 免打扰 / 频控（§2.7）→ 计算 delay 与 jobId
             5. 入队 notification-push { notificationId }，写 deliveries(queued)
推送工人
  → 读通知 + 设备（每台设备一条 delivery）
  → 生成文案（§2.6）
  → 按 provider 调适配器
  → 成功：sent；无效 Token：设备 disabledAt，skipped(invalid_token)；可重试错误：BullMQ 重试（指数退避，5 次）
```

适配器接口（`services/api/src/lib/push/`）：

```ts
type PushMessage = {
  title: string;
  body: string;
  /** 站内路径，如 /spaces/{spaceId}?page={pageId}&comment={commentId} */
  href: string;
  /** 同一页面的通知用同一 threadId，系统通知栏会归为一组 */
  threadId: string;
  badge?: number; // 未读数
};

type PushResult =
  | { ok: true }
  | { ok: false; retryable: boolean; invalidToken: boolean; error: string };

interface PushProvider {
  readonly name: "apns" | "fcm" | "jpush" | "webpush";
  readonly configured: boolean;
  send(device: PushDevice, message: PushMessage): Promise<PushResult>;
}
```

各提供方：

| 提供方 | 实现 | 无效 Token 判定 |
|---|---|---|
| APNs | HTTP/2 + token 鉴权（`.p8` 密钥、Key ID、Team ID，topic = bundle id）；可用 `@parse/node-apn` | HTTP 410，或 400 `BadDeviceToken` |
| FCM | HTTP v1 `projects/{id}/messages:send`，服务账号 OAuth2（`google-auth-library`） | `UNREGISTERED`、`INVALID_ARGUMENT`（token 字段） |
| 国内 Android | 适配器占位，按 PRD 开放问题 #7 的结论实现（极光 / 个推，或厂商通道） | 以服务商错误码为准 |
| Web Push | `web-push` 库 + VAPID | HTTP 404 / 410 |

测试：所有适配器都通过 `setPushProviderForTests()` 注入内存实现（与一期 `setStorageDriverForTests` 同模式），集成测试不访问真实推送服务。

### 2.6 文案与深链

- 标题：沿用站内通知标题（如「张三 在评论中提及了你」）。
- 正文：页面标题（≤ 40 字）+ 评论摘要（≤ 60 字，NF-08 要求的截断比邮件更短）。用户偏好里新增「推送只显示标题」开关，开启时正文固定为「你有一条新消息」。
- `href`：服务端由 payload 生成站内路径，与 `apps/web/src/lib/notifications.ts` 的 `notificationDeepLink` 规则一致，二者抽到 `packages/shared` 共用，避免两端规则漂移。
- `badge`：入队时读取未读数；iOS 角标与站内未读保持一致。

### 2.7 免打扰与频控合并（F-NTF-07/08）

偏好扩展：

```prisma
// NotificationPreference 新增
quietStartMin Int?    @map("quiet_start_min") // 0–1439，本地时间分钟
quietEndMin   Int?    @map("quiet_end_min")
timeZone      String? @map("time_zone")       // IANA，如 Asia/Shanghai；首次由客户端上报
pushTitleOnly Boolean @default(false) @map("push_title_only")
```

- **免打扰**：入队时若当前处于用户时区的免打扰区间（支持跨午夜，如 22:00–08:00），设置 BullMQ `delay` 到区间结束；站内通知照常实时可见。区间结束时再检查一次该通知是否已读，已读则 `skipped(read)`，不再推送。
- **合并**：同一用户、同一页面在 60 秒内的多条推送合并为一条。实现：jobId = `push-{userId}-{pageId}-{窗口起点}`，首条入队 delay 30 秒；同窗口后续通知只写 delivery(queued)，不新建 job；工人执行时读取窗口内该用户该页面的未读通知，条数 > 1 时文案为「{第一个人} 等 N 条新消息 · {页面标题}」。
- **频控上限**：每用户每小时最多 30 条推送（Redis 计数），超出部分 `skipped(rate_limited)`，站内仍可见。

### 2.8 Web Push（F-NTF-04）

- 复用 §2.3 的 `push_devices`（`platform=web`，`provider=webpush`，`token` 存 endpoint，`keys` 存 p256dh/auth）。
- Web 端新增 Service Worker（`apps/web/public/sw.js`）：处理 `push` 显示通知，`notificationclick` 打开 `href`。
- 设置页「浏览器通知」开关：调用 `Notification.requestPermission()` → `pushManager.subscribe({ applicationServerKey: VAPID 公钥 })` → `POST /push/devices`。
- 限制：只在 HTTPS（或 localhost）可用；iOS Safari 仅支持「添加到主屏幕」的 Web App（iOS 16.4+）。Capacitor 壳内不启用 Web Push，避免和 App Push 重复。

### 2.9 移动端（F-MOB-03）

- 安装 `@capacitor/push-notifications`；iOS 打开 Push Notifications capability，Android 配置 `google-services.json`（FCM）或服务商 SDK。
- Web 侧新增 `lib/native-push.ts`，仅在 `Capacitor.isNativePlatform()` 时生效：
  1. 登录后若偏好 `appPush` 开启 → `requestPermissions()` → `register()`
  2. `registration` 事件拿到 token → `POST /push/devices`
  3. `registrationError` → 不打断使用，设置页显示「通知权限未开启」与引导（F-PUSH-05）
  4. `pushNotificationActionPerformed` → 读取 `href` → 工作区路由跳转（WebView 已在应用内，直接 `router.push`）
- 冷启动点击：Capacitor 在 WebView 就绪后才派发事件；需在根布局尽早注册监听，并缓存首个事件直到路由可用。
- 首次请求权限的时机：不在启动时弹，而是在用户第一次被 @ 或进入通知设置时引导（提高授权率）。

### 2.10 风险

| 风险 | 缓解 |
|---|---|
| 国内 Android 无 Google 服务，FCM 不可达 | 适配器可替换；PRD 开放问题 #7 必须在 T-201 前给出结论；兜底：站内 + 邮件 |
| Token 失效未清理导致大量失败请求 | 无效 Token 立即 `disabledAt`；连续失败 3 次的设备停用 |
| 推送正文泄露机密 | 截断更短 + 「只显示标题」开关；推送内容不含正文段落，只含评论摘要 |
| 开发环境无法真机验证 | 提供方注入内存实现完成集成测试；真机冒烟放在 T-204 |

### 2.11 验收

- 同一账号两台设备都收到推送；其中一台登出后只剩另一台收到
- 关闭 `appPush` 后不再推送，站内仍有记录
- 免打扰区间内产生的通知在区间结束后推送；期间已读的不推送
- 60 秒内同一页面 3 次 @ 只收到 1 条推送，文案含条数
- 点击推送打开对应页面（冷启动与后台两种情况）
- 提供方返回无效 Token 后该设备被停用
- `notification_deliveries` 可统计 P95 投递时延

---

## 3. 实时协同编辑（P1）

### 3.1 目标

多人同时编辑同一页面时实时合并修改，看到彼此的光标与选区（PRD §4.2、NF-05）；取代一期「后写覆盖 + 版本回滚」。

### 3.2 方案选型

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| **Yjs + Hocuspocus + Tiptap Collaboration** | Tiptap 官方路径；CRDT 离线合并；Hocuspocus 提供鉴权钩子、持久化、Redis 横向扩展 | 新增常驻 WebSocket 服务；文档状态多一份二进制 | **采用** |
| ProseMirror collab（OT，中心化步骤） | 无新数据格式 | 需自写服务端步骤序列与重放；断线重连复杂 | 不采用 |
| Liveblocks / Tiptap Cloud 等托管 | 运维最少 | 数据出境与成本；与自托管定位不符 | 不采用 |

### 3.3 架构

```text
浏览器（Tiptap + Collaboration + CollaborationCursor）
   │  WebSocket /collab   （HocuspocusProvider，documentName = page:{pageId}）
   ▼
services/collab（Hocuspocus Server，Node 22）
   ├── onAuthenticate：读取 Cookie → 调 API 内部接口校验会话与空间角色
   ├── Database 扩展：fetch / store → PostgreSQL（pages.yjs_state）
   ├── onStoreDocument（防抖 2s）：Y.Doc → Tiptap JSON → 调 API 内部保存
   └── Redis 扩展（多实例时）：跨实例广播
```

- `services/collab` 与 `services/api` 共享 `packages/shared` 与 Prisma Client，但**不复制业务逻辑**：派生数据（搜索文本、出链、@ 通知、版本）统一通过 API 的内部保存入口完成。
- 内部接口只在内网可达，用共享密钥 `COLLAB_INTERNAL_SECRET` 鉴权，不暴露到公网路由。

### 3.4 数据模型

```prisma
// Page 新增
yjsState     Bytes?    @map("yjs_state")      // Y.Doc 的二进制更新（encodeStateAsUpdate）
yjsUpdatedAt DateTime? @map("yjs_updated_at")
```

- `content_json` 仍是**对外唯一的正文格式**：搜索、出链、版本、公开分享、只读渲染都读它。`yjs_state` 只服务于协同编辑。
- 首次打开没有 `yjs_state` 的页面时，collab 服务用 `TiptapTransformer.toYdoc(content_json)` 初始化（懒迁移，不做批量回填）。

### 3.5 保存与派生数据

- 协同模式下浏览器**不再** `PATCH contentJson`；标题仍走 `PATCH title`。
- collab 服务 `onStoreDocument`（防抖 2 秒，最长 10 秒强制落库）：
  1. 写 `yjs_state`
  2. `TiptapTransformer.fromYdoc()` 得到 JSON
  3. 调用内部接口 `POST /internal/pages/:id/content { contentJson, editorIds }`，该接口复用 `PATCH /pages/:id` 的同一套保存函数：`search_text`、`page_links` 同步、正文 @ 差集通知、版本快照
- 需要先把 `routes/pages.ts` 里 PATCH 的保存逻辑抽成 `lib/page-save.ts` 的 `savePageContent()`，供 PATCH 与内部接口共用（这是 §3 的第一个任务，可单独交付）。

### 3.6 版本与「操作者」

- 一次落库可能包含多人的修改。`editorIds` 由 collab 服务记录：自上次落库以来在 `onChange` 中出现过的用户。
- 版本快照的 `created_by_id` 取本次落库中最后修改的用户；新增 `page_versions.editor_ids uuid[]` 记录全部参与者，版本面板显示「张三、李四 等 3 人」。
- 合并规则（T-103）在协同下调整为：「最新版本是编辑快照、10 分钟内创建、且参与者集合包含本次全部参与者」时合并，否则新增。

### 3.7 回滚、只读与权限

- **回滚**：`restore` 接口除了写 `content_json`，还要让在线文档同步到回滚内容。做法：API 调 collab 内部接口 `POST /internal/documents/:pageId/replace { contentJson }`，collab 服务在同一 Y.Doc 内用一个事务替换整个片段并广播；无人在线时直接清空 `yjs_state`，下次打开按 `content_json` 重建。
- **viewer**：`onAuthenticate` 返回只读上下文，`connection.readOnly = true`；服务端丢弃只读连接发来的更新（不依赖前端禁用）。
- **权限变更**：成员被移出空间或降级时，API 发布事件，collab 服务断开该用户在该空间的连接（Redis pub/sub 频道 `collab:revoke`）。
- **页面删除**：软删时断开该文档所有连接并卸载文档。

### 3.8 前端

- 编辑器：`StarterKit.configure({ history: false })`（协同下撤销改由 Yjs UndoManager 处理）、`Collaboration`、`CollaborationCursor`（名字 / 颜色 / 头像来自 `PublicUser`）。
- 在线成员：编辑器顶部显示正在查看本页的成员头像（awareness 状态）。
- 连接状态：「已连接 / 正在重连 / 离线编辑中」替换一期的「已保存 / 保存中」文案；离线期间的修改在重连后自动合并。
- 降级：`COLLAB_URL` 未配置或 WebSocket 连接 10 秒内失败时，退回一期单人自动保存模式并提示。

### 3.9 风险

| 风险 | 缓解 |
|---|---|
| Tiptap v2 与 Collaboration 扩展的版本组合；未来升级 v3 | 二期开始前评估是否先升 Tiptap v3（自定义节点 `pageLink`、`userMention`、表格、代码高亮都需回归） |
| 自定义节点（`pageLink`、`userMention`、图片的签名 URL）在 Y.Doc 中的属性同步 | 图片节点只同步 `fileId`，`src` 在客户端渲染时现取签名地址，不进入协同状态 |
| `yjs_state` 体积持续增长 | 落库时用 `Y.encodeStateAsUpdate` 全量重编码（会做 GC）；超过 2 MB 告警 |
| 派生逻辑被调用两次（PATCH 与协同同时存在） | 协同模式下前端不发 PATCH contentJson；内部接口与 PATCH 共用同一函数，幂等 |
| 断网长时间离线后合并出意外内容 | 保留版本快照，可回滚；文案提示 |

### 3.10 验收

- 两个浏览器同时编辑同一段落，修改互相可见且不丢失；彼此光标带名字
- viewer 连接只读，伪造更新被服务端丢弃
- 协同编辑后搜索、反向链接、正文 @ 通知、版本面板都正确更新
- 回滚时在线编辑者的编辑器内容即时替换
- 被移出空间的用户连接立即断开

---

## 4. 选区评论（P1）

### 4.1 目标

选中正文一段文字发起评论，评论线程锚定在这段文字上，正文被修改后锚点跟随移动。复用一期整页评论的回复、@、通知与「已解决」（T-94）。

### 4.2 方案

| 方案 | 说明 | 结论 |
|---|---|---|
| **文档内 Mark** | Tiptap 自定义 Mark `commentAnchor { threadId }` 包住被评论文本，随正文保存与协同同步 | **采用** |
| 外部偏移量 | 评论表存 `from/to` 字符位置 | 正文一改就错位，需要复杂映射，不采用 |
| Yjs RelativePosition | 精确且跟随编辑 | 只在协同模式可用，单人模式与只读渲染仍需另一套，不采用作为主方案 |

Mark 方案在单人模式与协同模式下行为一致：锚点就是文档的一部分，编辑、复制、撤销都自然跟随。

### 4.3 数据与接口

```prisma
// Comment 新增（仅根评论使用）
anchorType  String  @default("page") @map("anchor_type") // page | text
anchorQuote String? @map("anchor_quote")                 // 发起时被选中的原文，≤ 200 字
```

- 新建选区评论：前端先在正文加 `commentAnchor` Mark（`threadId` 为客户端生成的 UUID），保存正文后调用 `POST /pages/:id/comments { body, anchor: { threadId, quote } }`；服务端用该 UUID 作为根评论 id。
- 列表接口返回 `anchorType`、`anchorQuote`；前端根据正文中是否仍存在对应 Mark 判断锚点是否失效。
- 锚点失效（被评论文本被整段删除）：线程保留，显示为「原文已删除」并展示 `anchorQuote`。
- 解决线程：保留 Mark，但样式变淡；重新打开恢复高亮。
- 搜索、出链解析、版本快照忽略 `commentAnchor` Mark（不影响 `search_text`）。

### 4.4 前端

- 选中文字后浮出「评论」按钮（桌面）；移动端在选区菜单中提供。
- 被评论文本淡黄色高亮；点击高亮打开右栏并定位到线程；在右栏点线程滚动到正文对应位置。
- viewer 可以发起选区评论（与一期「viewer 可评论」一致），但 viewer 不能修改正文。为此 Mark 的添加需要绕过只读：前端调用 `POST /pages/:id/comment-anchors { threadId, from, to }`，由服务端（或协同服务）在文档中插入 Mark。这一点需要在 change 中单独评审。

### 4.5 风险

- viewer 插入 Mark 意味着 viewer 产生了正文修改：版本快照、`updated_by` 是否记录 viewer 需要定义（建议：锚点插入不产生版本、不改 `updated_by`）。
- 复制含 Mark 的文字到其他页面：粘贴时剥离 `commentAnchor`。

---

## 5. 页面分享外链与公开阅读（P1）

### 5.1 目标

空间 editor / admin 可为页面生成分享链接，未登录的人通过链接只读访问；可设置是否包含子页面、过期时间，可随时撤销。

### 5.2 数据模型

```prisma
model ShareLink {
  id              String    @id @default(uuid()) @db.Uuid
  pageId          String    @map("page_id") @db.Uuid
  tokenHash       String    @unique @map("token_hash") // SHA-256(token)，明文只在创建时返回一次
  includeChildren Boolean   @default(false) @map("include_children")
  expiresAt       DateTime? @map("expires_at")
  revokedAt       DateTime? @map("revoked_at")
  createdById     String    @map("created_by_id") @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at")
  lastAccessedAt  DateTime? @map("last_accessed_at")

  page Page @relation(fields: [pageId], references: [id], onDelete: Cascade)

  @@index([pageId])
  @@map("share_links")
}
```

### 5.3 接口

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/pages/:id/shares` | editor+ | 创建；返回 `{ share, url }`，`url` 含明文 token（只返回这一次） |
| GET | `/pages/:id/shares` | editor+ | 列表（不含 token） |
| DELETE | `/shares/:id` | editor+ | 撤销 |
| GET | `/public/shares/:token` | 无 | 返回页面标题、`content_json`、更新时间；`includeChildren` 时返回子页面树 |
| GET | `/public/shares/:token/pages/:pageId` | 无 | 子页面（必须是该分享根页面的后代） |
| GET | `/public/shares/:token/files/:fileId/url` | 无 | 图片签名地址；校验文件属于该页面所在空间**且**被该页面（或允许的子页面）正文引用 |

### 5.4 安全

- token 为 32 字节随机数（base64url），库里只存哈希；与会话 token 同等对待。
- 公开接口限流（按 IP 每分钟 60 次），失败一律 404（不区分不存在、已过期、已撤销）。
- 公开内容**剥离**：评论、成员信息、`userMention` 节点替换为纯文本 `@昵称`、`pageLink` 指向分享范围外的页面时只显示标题不可点击。
- 页面被软删、空间被归档后分享自动失效。
- 公开页响应头：`X-Robots-Tag: noindex`、`Referrer-Policy: no-referrer`、严格 CSP。

### 5.5 前端

- 新路由 `apps/web/src/app/s/[token]/page.tsx`：服务端渲染只读页面（同一个 `DocumentEditor`，`editable=false`），无工作区壳。
- 页面「分享」对话框：开关、包含子页面、过期时间（不过期 / 7 天 / 30 天）、复制链接、撤销。
- 空间级「公开到互联网」（PRD 开放问题 #5）不在本方案内；如需要，可在分享模型上加 `spaceId` 维度扩展。

---

## 6. 标签体系与首页「常用 / 待更新」（P2）

### 6.1 标签

```prisma
model Tag {
  id        String   @id @default(uuid()) @db.Uuid
  spaceId   String   @map("space_id") @db.Uuid
  name      String   // 空间内唯一，不区分大小写
  color     String?
  createdAt DateTime @default(now()) @map("created_at")
  @@unique([spaceId, name])
  @@map("tags")
}

model PageTag {
  pageId String @map("page_id") @db.Uuid
  tagId  String @map("tag_id") @db.Uuid
  @@id([pageId, tagId])
  @@index([tagId])
  @@map("page_tags")
}
```

- 标签按空间隔离；editor+ 可为页面打标签、创建新标签；admin 可重命名 / 删除标签。
- 页面元信息区显示标签；页面树支持按标签筛选；搜索接口增加 `tag` 过滤参数。
- 以后接 Meilisearch（§10）时标签作为可过滤字段。

### 6.2 首页「常用」

```prisma
model PageView {
  userId       String   @map("user_id") @db.Uuid
  pageId       String   @map("page_id") @db.Uuid
  viewCount    Int      @default(1) @map("view_count")
  lastViewedAt DateTime @default(now()) @map("last_viewed_at")
  @@id([userId, pageId])
  @@index([userId, lastViewedAt])
  @@map("page_views")
}
```

- 打开页面详情时 upsert（同一用户同一页面 10 分钟内只计一次，用 `last_viewed_at` 判断，不另建缓存）。
- 「常用」排序分 = `view_count × 时间衰减`（如 `exp(-天数/14)`），在 SQL 中计算，取前 10。
- 浏览记录只属于本人，不对他人可见；不用于任何统计面板（隐私）。

### 6.3 首页「待更新」

- 定义：我创建或最后修改的、已发布的页面，超过 90 天未修改。
- 直接查询 `pages`，无需新表；以后若有「负责人」字段（三期「过期提醒与负责人机制」）再替换口径。

`GET /home` 增加 `frequentPages`、`stalePages` 两组，首页增加两个模块。

---

## 7. 模板中心（P2）

### 7.1 模型

- **内置模板**：代码内置（`packages/shared/src/templates/*.json`），如 PRD、会议纪要、周报、技术方案；随版本发布，不入库。
- **空间模板**：`pages` 新增 `is_template boolean`；模板页仍在页面树之外的「模板」分组中管理，复用页面编辑、版本、权限。

### 7.2 接口与流程

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/spaces/:id/templates` | 内置 + 本空间模板 |
| POST | `/spaces/:id/pages` | 扩展：`{ templateId? }`，服务端复制模板的标题与 `content_json` |
| POST | `/pages/:id/save-as-template` | editor+：把现有页面另存为空间模板 |

- 复制时：图片节点的 `fileId` 保持引用（同空间可读）；跨空间使用模板时不复制图片（替换为占位提示），避免越权引用其他空间文件。
- 模板支持简单变量：`{{date}}`、`{{user}}`，创建时替换（只做这两个，不做通用模板语言）。
- 新建页面对话框增加模板选择（含预览）。

---

## 8. 附件（P2）

### 8.1 现状

T-40 已有 `files` 表、预签名上传、MIME 白名单（仅图片）、大小上限（`S3_MAX_UPLOAD_BYTES`，默认 5 MiB）。

### 8.2 方案

- 白名单扩展：PDF、Office（docx/xlsx/pptx）、纯文本、Markdown、CSV、ZIP；**禁止** HTML、SVG、可执行文件。
- 附件单独上限（如 50 MiB，环境变量 `S3_MAX_ATTACHMENT_BYTES`），与图片上限分开。
- `files` 新增 `original_name`、`kind`（`image|attachment`）。
- 编辑器新增节点 `attachment { fileId, name, size, mimeType }`，显示为文件卡片；入口：Slash `/附件`、工具栏、拖拽非图片文件。
- 下载：`GET /files/:id/url?download=1` 生成带 `response-content-disposition=attachment; filename*=...` 的签名地址，强制下载而不是浏览器内联打开（防止伪装文件执行脚本）。
- PDF 预览：可选，用浏览器内置 PDF 查看器在新标签页打开（仍走 `Content-Disposition: inline` 且仅限 `application/pdf`）。
- 孤儿文件：附件节点被删除后文件仍在存储中；与 T-12 头像相同，后续统一做「未被任何正文或版本引用的文件」清理任务。

### 8.3 风险

- 恶意文件分发：可选接入 ClamAV 扫描（上传 complete 时异步扫描，未通过前不允许下载）。默认不启用，写入 SECURITY 残余风险。

---

## 9. 更细页面权限与水印（P2）

### 9.1 目标

在空间角色之外，允许把某个页面（及其子页面）限制为「仅指定成员可见 / 可编辑」。

### 9.2 模型（只收窄，不放宽）

```prisma
// Page 新增
restricted Boolean @default(false) // 开启后只有授权列表中的人（及空间 admin）可访问本页与后代

model PagePermission {
  pageId String    @map("page_id") @db.Uuid
  userId String    @map("user_id") @db.Uuid
  role   SpaceRole // editor | viewer（不能高于其空间角色）
  @@id([pageId, userId])
  @@map("page_permissions")
}
```

规则：

- 页面权限**只能在空间角色基础上收窄**：空间 viewer 不能通过页面授权变成 editor；不是空间成员的人不能通过页面授权访问。这样一期所有「非成员 404」的保证不变。
- 继承：页面受限状态由最近的 `restricted = true` 祖先决定；该祖先的授权列表对整个子树生效。
- 空间 admin 始终可访问（避免页面被锁死）。
- 有效权限计算：递归 CTE 沿 `parent_id` 向上找最近的受限祖先；结果在单次请求内缓存。

### 9.3 影响面（必须逐一改造并测试）

页面读写、页面树列表（隐藏无权页面）、搜索结果、反向链接（来源页无权时不显示）、首页三组列表、评论读写、通知接收人（无权者不通知）、版本、协同连接鉴权（§3.7）、分享链接（受限页面是否允许分享需定义，建议：仅 admin 可为受限页面创建分享）、模板复制、附件读取。

这是二期改动面最大的功能，建议放在协同编辑之后、并扩充 `authz.integration.test.ts` 后再上线。

### 9.4 水印（可选）

- 前端在页面阅读区叠加半透明重复文字（`昵称 · 邮箱前缀 · 日期`），CSS 背景实现，不进入文档内容。
- 仅起威慑作用，无法防截图；写入 SECURITY 说明，避免被误认为安全能力。
- 空间级开关（admin 设置）。

---

## 10. 搜索升级：Meilisearch（P2，评估项）

### 10.1 触发条件

满足任一再上线：页面数 > 5 万；`pg_trgm` 查询 P95 > 300ms；需要拼写容错 / 相关度排序 / 多字段高亮。否则继续 PostgreSQL（一期 T-60/T-62 方案）。

### 10.2 方案要点

- 索引文档：`{ id, spaceId, title, body(search_text), tags, restricted, allowedUserIds?, updatedAt }`。
- 同步：在 `savePageContent()`、软删、移动、标签变更处写 outbox 表 `search_outbox(page_id, op, created_at)`，工人批量推送到 Meilisearch；全量重建脚本用于首次导入与修复。
- 权限过滤：查询时按「用户所在空间 id 列表」过滤；有页面权限（§9）时再加 `restricted = false OR allowedUserIds = me`。
- 摘要与高亮：改用 Meilisearch 的 `_formatted` 结果，但前端仍用 T-62 的 `HighlightText` 做文本拆分渲染，不注入 HTML。
- 回退：`MEILI_URL` 未配置或服务不可用时自动回退到 PostgreSQL 查询。

---

## 11. 测试、部署与运维

### 11.1 测试

| 层 | 内容 |
|---|---|
| 单元 | 推送文案与截断、免打扰区间计算（含跨午夜与时区）、合并窗口、有效权限计算、模板变量替换 |
| 集成（Vitest + 真实 PG） | 每个新接口的鉴权矩阵；推送提供方用内存实现；collab 服务用 `@hocuspocus/server` 的测试实例 + 两个 `HocuspocusProvider` 客户端 |
| 端到端（新增） | Playwright：两个浏览器上下文协同编辑；分享链接匿名访问 |
| 真机 | iOS / Android 推送到达、点击深链、冷启动 |

**CI 已修复（2026-12-03，原建议 T-205）**：Web lint 遗留的 react-hooks 报错已清零；`apps/web` 的 `typecheck` 先跑 `next typegen` 生成路由类型；`ci.yml` 加入 Postgres 16 与 Redis 7 服务并在测试前执行 `prisma migrate deploy`。二期新增的集成测试直接在 CI 中运行。

### 11.2 部署

`docker-compose.yml` 新增：

```yaml
collab:     # services/collab，暴露 1234，经反向代理 /collab（WebSocket）
push-worker:  # pnpm --filter @kb/api start:worker:notification-push
meilisearch:  # 可选，profiles: [search]
```

反向代理需要为 `/collab` 开启 WebSocket 升级与较长的空闲超时（≥ 60s，客户端心跳 30s）。

### 11.3 观测

- 推送：按渠道 / 提供方统计 sent / failed / skipped 与 P95 时延（来自 `notification_deliveries`）。
- 协同：在线连接数、文档数、落库失败次数、单文档 `yjs_state` 体积。
- 成本（NF-09）：推送服务商用量按日统计，超过阈值告警。

---

## 12. 实施顺序与任务拆分（建议）

`docs/TASKS.md` 已有 T-110（Web Push）与 T-200–T-204（App Push）。其余为**建议新增**编号，评审通过后再写入 TASKS。

| 顺序 | 任务 | 内容 | Depends |
|---|---|---|---|
| 0 | ~~T-205（建议）~~ | CI 修复：Postgres 服务、迁移、lint 遗留（**已完成**，见 §11.1） | — |
| 1 | **T-200** | `push_devices` + 注册 / 注销接口；设备绑定会话 | T-80、T-123 |
| 2 | T-206（建议） | `notification_deliveries` + 统一扇出入口 `fanOutNotification` | T-200 |
| 3 | **T-201** | 推送工人 + APNs / FCM 适配器（内存实现测试） | T-206 |
| 4 | **T-202** | 文案、深链（`packages/shared` 共用）、未授权降级 | T-201 |
| 5 | **T-204** | Capacitor 推送插件、权限引导、点击跳转 | T-200、T-123 |
| 6 | **T-203** | 偏好开关、免打扰、频控合并 | T-201、T-81 |
| 7 | T-110 | Web Push（复用设备表与工人） | T-206 |
| 8 | T-210（建议） | 抽出 `savePageContent()` 共享保存逻辑 | — |
| 9 | T-211（建议） | `services/collab` + 鉴权 + 持久化 + 前端协同编辑 | T-210 |
| 10 | T-212（建议） | 协同下的版本参与者、回滚同步、权限撤销断开 | T-211 |
| 11 | T-213（建议） | 选区评论 | T-211、T-94 |
| 12 | T-214（建议） | 分享外链与公开阅读 | — |
| 13 | T-215 / T-216 / T-217（建议） | 标签；首页常用 / 待更新；模板中心 | — |
| 14 | T-218（建议） | 附件 | T-40 |
| 15 | T-219（建议） | 页面级权限 + 水印 | T-211、T-214 |
| 16 | T-304 | Meilisearch（满足 §10.1 条件时） | T-60 |

依赖关系：

```text
T-200 → T-206 → T-201 → T-202
   └──────────────┐      └→ T-203
T-123 ─→ T-204 ◀─┘
T-206 → T-110
T-210 → T-211 → T-212
           └→ T-213
T-211 + T-214 → T-219
```

推送链（T-200 起）与协同链（T-210 起）互不依赖，可以并行。

---

## 13. 开放问题（开发前需要结论）

| # | 问题 | 影响 | 默认建议 |
|---|---|---|---|
| 1 | 国内 Android 推送：自接厂商通道还是极光 / 个推（PRD #7） | T-201 适配器、成本 | 先接一家服务商统一厂商通道，适配器保留替换能力 |
| 2 | 协同前是否先升级 Tiptap v3 | T-211 工作量与风险 | 评估一周再定；不升级也可在 v2 上实现 |
| 3 | 分享是否允许空间级公开（PRD #5） | §5 模型 | 二期只做页面级 |
| 4 | 受限页面能否被分享 | §5、§9 | 仅空间 admin 可分享受限页面 |
| 5 | 选区评论中 viewer 插入锚点是否产生版本 | §4.5 | 不产生版本、不改 `updated_by` |
| 6 | 推送默认开启还是默认关闭 | 授权率、打扰 | 偏好默认开启，但系统权限在首次被 @ 时才请求 |
| 7 | Meilisearch 是否进入二期 | §10 | 按 §10.1 指标决定，默认不进 |

---

## 14. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.1 | 2026-12-03 | 初稿：一期完成后整理二期全部重点功能的技术方案、任务拆分与开放问题 |
