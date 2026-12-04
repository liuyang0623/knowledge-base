# 技术详细设计

| 项 | 内容 |
|---|---|
| 产品 | Knowledge Base |
| 文档版本 | v0.2 |
| 状态 | 草案（随实现滚动更新） |
| 创建日期 | 2026-11-25 |
| 依据 | [PRD v0.2](./PRD.md)、[TECH_SELECTION v0.1](./TECH_SELECTION.md)、[UI_LAYOUT](./UI_LAYOUT.md)、[TASKS](./TASKS.md) |
| 行为规格 | `openspec/specs/`（已落地能力以规格为准） |

本文是**实现契约**：目录、数据模型、API、关键序列。产品意图见 PRD；选型理由见 TECH_SELECTION。实现变更优先走 OpenSpec，归档后回写本节或对应规格。

---

## 1. 仓库与目录约定

```text
knowledge-base/
├── apps/
│   ├── web/              # Next.js App Router（主 UI）
│   ├── desktop/          # Tauri 2 壳（T-122；dev 加载 Web URL）
│   └── mobile/           # Capacitor 7 壳（T-123；dev 加载 Web URL）
├── packages/
│   ├── shared/           # Zod、常量、公开类型
│   ├── api-client/       # fetch 客户端（credentials: include）
│   ├── ui/               # 共享 UI 原语
│   └── editor/           # Tiptap 封装
├── services/
│   └── api/              # Fastify + Prisma
├── docs/                 # PRD / 选型 / 设计 / 运维 / CI
├── openspec/             # SDD：specs + changes
├── docker-compose.yml    # postgres / redis /（可选）minio
└── .github/workflows/    # CI + CodeQL
```

| 约定 | 说明 |
|---|---|
| API 前缀 | `/api/v1`（`@kb/shared` 的 `API_PREFIX`） |
| 包名 | `@kb/*` |
| 包管理 | pnpm workspace；Node ≥ 22 |
| 开发 Cookie | Web 通过 Next `rewrites` 把 `/api/*` 代理到 API，同源种 Cookie；`NEXT_PUBLIC_API_URL` 留空（三端壳同此路径，见 [OPS §1.4](./OPS.md)） |
| 密钥 | 仅环境变量；见 [OPS.md](./OPS.md) 与 `.env.example` |

---

## 2. 逻辑架构

```text
Browser / Tauri / Capacitor WebView
        │  HTTPS + Cookie (kb_session)
        ▼
   apps/web (Next.js)
        │  /api/* rewrite → API（dev）
        ▼
   services/api (Fastify)
        ├── PostgreSQL 16（主数据、Session、MVP 搜索）
        ├── Redis 7（通知邮件 BullMQ 队列，T-82）
        └── S3 / MinIO（附件上传 T-40）
```

鉴权：服务端 Session 表 + HttpOnly Cookie；业务路由通过 `requireUser`（或等价）强制鉴权。空间写操作经 `requireSpaceAdmin`；读详情经 `requireSpaceMember`（非成员统一 404）。

---

## 3. 数据模型（Prisma / PostgreSQL）

权威 schema：`services/api/prisma/schema.prisma`。下文为设计级摘要。

### 3.1 已落地（认证相关）

| 表 | 要点 |
|---|---|
| `users` | `email` 唯一；`password_hash` 可空（GitHub-only）；`email_verified_at`；`display_name`；`avatar_url` |
| `sessions` | `token_hash`（SHA-256）、`expires_at`、`user_id` |
| `email_verification_challenges` | 注册验证码哈希、过期、尝试次数、`purpose=register` |
| `oauth_accounts` | `provider` + `provider_user_id` 唯一；绑 `user_id` |

### 3.2 空间（T-20 已落地）

| 表 | 要点 |
|---|---|
| `spaces` | `name`、`slug` 唯一、`description`、`archived_at`（软归档） |
| `space_members` | `(space_id, user_id)`；角色 `admin\|editor\|viewer`；创建者写入 `admin` |

### 3.3 已建表、业务 API 待实现

| 表 | 用途 |
|---|---|
| `pages` | 树形页面；`content_json`（Tiptap JSON）；`status` draft/published；`deleted_at` 软删（T-22） |
| `page_links` | 出链同步（T-51）+ 入链列表 API/面板（T-52） |
| `comments` | 评论线程 |
| `comment_mentions` | 评论结构化 @（comment_id, user_id） |
| `page_versions` | 版本快照 |
| `notifications` / `notification_preferences` | 通知中心 |
| `files` | 对象存储元数据；`space_id`、`status` pending/ready（T-40） |

### 3.4 ER（核心）

```text
User 1──* Session
User 1──* OauthAccount
User *──* Space （via SpaceMember.role）
Space 1──* Page （parent_id 自引用树）
Page 1──* PageLink（from/to）
Page 1──* Comment / PageVersion
User 1──* Notification
```

---

## 4. API 约定

### 4.1 通用

| 项 | 约定 |
|---|---|
| Base | `/api/v1` |
| 成功 | JSON；`204` 无体（如 logout） |
| 错误 | `{ "error": { "code": string, "message": string } }` |
| 鉴权 | Cookie `kb_session`（名可配）；未登录受保护接口 → `401` + `UNAUTHORIZED` |
| 校验 | 请求体 Zod（`@kb/shared`） |

### 4.2 已实现：认证

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| GET | `/health` | 否 | 存活探活 |
| POST | `/auth/register` | 否 | 创建/更新未验证用户并发码 |
| POST | `/auth/verify-email` | 否 | 验码 → 会话 Cookie |
| POST | `/auth/resend-verification` | 否 | 重发（限流） |
| POST | `/auth/login` | 否 | 邮箱+密码；未验证 → `403 EMAIL_NOT_VERIFIED` |
| POST | `/auth/logout` | Cookie | 作废会话 |
| GET | `/auth/me` | 是 | 公开用户字段 |
| PATCH | `/auth/me` | 是 | 改昵称 `{ displayName }`（trim 1–64，`strict` 拒其他字段）（T-12） |
| POST | `/auth/me/avatar/presign` | 是 | `{ mimeType: jpeg\|png\|webp, sizeBytes ≤ 2 MiB }` → `{ key, uploadUrl, headers, expiresAt }`（T-12） |
| POST | `/auth/me/avatar/complete` | 是 | `{ key }`；键须为本人前缀，HEAD 校验大小与类型 → `{ user }`（T-12） |
| DELETE | `/auth/me/avatar` | 是 | 清除自定义头像（幂等）→ `{ user }`（T-12） |
| GET | `/users/:id/avatar` | 是 | 302 到签名读地址；无自定义头像 404（T-12） |
| GET | `/auth/github` | 否 | OAuth 跳转；未配置 → `503` |
| GET | `/auth/github/callback` | 否 | 回调种 Cookie → 重定向 Web |

行为细节见 `openspec/specs/user-auth/spec.md`。

### 4.2a 个人资料与头像（T-12 / `user-profile`）

- 路由在 `routes/profile.ts`（含 `PATCH /auth/me`）
- 头像**不走 `files` 表**（`files.space_id` 必填且按空间鉴权）：`users.avatar_key` 存对象键 `users/{userId}/avatar/{uuid}.{jpg|png|webp}`；`users.avatar_url` 仍只存外部（GitHub）头像，不被覆盖
- complete 校验：键匹配 `^users/{本人 id}/avatar/{uuid}\.(jpg|png|webp)$`（否则 `INVALID_KEY`）；HEAD 不存在 `UPLOAD_INCOMPLETE`；`contentLength` 缺失或 > 2 MiB `FILE_TOO_LARGE`；`contentType` 缺失或与扩展名不符 `MIME_MISMATCH`。预签名 PUT 本身不限大小，约束全在 complete
- `PublicUser.avatarUrl`（`lib/public-user.ts`）：`avatar_key` → `/api/v1/users/{id}/avatar?v={uuid}`（换头像即换地址）；否则 `avatar_url`；否则 `null`
- `GET /users/:id/avatar`：需登录、不校验同空间；`Cache-Control: private, max-age=300`（≤ 签名 TTL）
- 旧头像对象不删除（存储驱动无删除接口）
- Web：`/settings/profile`；`UserMenu` 显示头像并监听 `kb:me-updated`（`lib/profile.ts` `emitMeUpdated`）就地刷新
- 协作界面头像（T-13 / `avatar-everywhere`）：`CommentAuthor.avatarUrl`、`PageVersionAuthor.avatarUrl`（未知作者 `null`）与 `PublicUser` 同规则，均经 `publicAvatarUrl`；成员列表本就返回 `PublicUser`。Web 用 `components/ui/user-avatar.tsx`（`UserAvatar`，Base UI 图片失败自动回退首字母，`lib/user-initial.ts` `initialOf`）显示于评论作者、评论 @ 候选、版本作者、成员页；编辑器 `@` 候选 `UserMentionCandidate.avatarUrl` 可选，只用于列表展示，不写入 `userMention` 节点 attrs
- 迁移 `20261203035945_user_avatar_key`（生成时同样删掉了误提议的 `DROP INDEX "pages_search_text_trgm_idx"`）

### 4.3 空间 API（T-20）

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/spaces` | 登录 | 创建；同事务写入创建者为 `admin`；slug 冲突 → `409 SLUG_TAKEN` |
| GET | `/spaces` | 登录 | 仅自己的成员空间；默认排除归档；`?includeArchived=true` 可选 |
| GET | `/spaces/:id` | 成员 | 非成员 → `404` |
| PATCH | `/spaces/:id` | admin | 更新 name/slug/description |
| POST | `/spaces/:id/archive` | admin | 设 `archivedAt` |

Web：`/spaces` 列表与创建/重命名/归档；顶栏「空间」入口；未登录访问 `/spaces` 时客户端跳转 `/login?next=/spaces`。

### 4.4 空间成员 API（T-21）

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| GET | `/spaces/:id/members` | 成员 | 含 `PublicUser` + role |
| POST | `/spaces/:id/members` | admin | body `{ email, role }`；仅已验证用户；`400 USER_NOT_FOUND` / `409 ALREADY_MEMBER` |
| PATCH | `/spaces/:id/members/:userId` | admin | 改 role；唯一 admin 降级 → `409 LAST_ADMIN` |
| DELETE | `/spaces/:id/members/:userId` | admin 移除他人，或本人退出 | 唯一 admin 不可移除/退出 → `409 LAST_ADMIN` |

Web：`/spaces/[id]/members`；空间列表「成员」入口。页面写操作需 `editor|admin`，只读 `viewer`。

### 4.5 页面（T-22 / `pages-crud`）

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/spaces/:spaceId/pages` | editor\|admin | 创建；校验父页同空间且未删；默认 `contentJson={}`、`status=draft` |
| GET | `/spaces/:spaceId/pages` | 成员 | 扁平列表 `PageSummary`（无 `contentJson`）；排除已软删 |
| GET | `/pages/:id` | 成员 | 详情含 `contentJson`；已删 → `404` |
| PATCH | `/pages/:id` | editor\|admin | 标题/父级/状态/`contentJson`/`sortOrder`；刷新 `updatedById` |
| POST | `/pages/:id/move` | editor\|admin | body `{ parentId: uuid\|null, index? }`；事务内重排目标父级下兄弟 `sortOrder`；拒绝移入自身/后代/跨空间（400 `INVALID_PARENT`）；不写版本、不改出链；返回受影响页 `{ pages }`。`PATCH parentId` 同样做环检测 |
| DELETE | `/pages/:id` | editor\|admin | 软删设 `deletedAt`；仍有未删子页 → `409 HAS_CHILDREN` |

错误：`403 FORBIDDEN`、`404 NOT_FOUND`、`400 INVALID_PARENT`、`409 HAS_CHILDREN`。

Web 管理：`/spaces/[id]/pages` 列表/新建/发布切换/软删（ConfirmDialog + toast）。

### 4.6 页面树工作区（T-23 / `page-tree-ui`）

| 路径 | 说明 |
|---|---|
| `/spaces/[spaceId]` | 真数据工作区：桌面三栏 + 移动列表→详情 |
| `?page=<pageId>` | 选中页深链；无效 id → toast 并回退 |
| `/` | 重定向到 `/spaces` |

- 数据：`listPages` 客户端组树；`getPage` 填中央区
- 正文：`@kb/editor` DocumentEditor + 防抖 PATCH（T-30）；viewer 只读
- 新建根页：`editor|admin`；`viewer` 隐藏入口
- 空间列表「打开」→ 工作区；「管理」→ `/pages`；「成员」保留

### 4.6.1 Viewer 只读 UX（T-31 / `editor-readonly`）

- 内容区顶部 muted 信息条：「你是该空间的查看者…」；标题为 `<h1>`；不渲染保存状态/重试
- TopBar / 移动工作区头：空间名旁角色 chip（管理员 / 编辑者 / 查看者）
- 侧栏与移动「新建」对 viewer 继续隐藏；`/pages` 管理页对 viewer 只读说明
- API 仍拒绝 viewer 写请求（403）；无新契约

### 4.7 文件上传（T-40 / `file-upload-s3`）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/spaces/:spaceId/files/presign` | editor/admin；MIME/大小校验；返回预签名 PUT |
| POST | `/files/:fileId/complete` | 直传后确认；HEAD 校验；`pending`→`ready` |
| GET | `/files/:fileId/url` | 空间成员短时读 URL |

- 对象私有；默认图片 MIME 白名单；`S3_MAX_UPLOAD_BYTES`（默认 5MiB）
- 缺 `S3_*` 或存储不可达 → `503 STORAGE_UNAVAILABLE`
### 4.7.1 编辑器插图（T-41 / `editor-image-upload`）

- TipTap Image 节点 attrs：`src`、`fileId`、`alt`
- Web：工具栏 / 粘贴 / 拖放 → T-40 presign→PUT→complete→读 URL → 插入；打开时按 `fileId` 刷新 `src`
- viewer 只读展示；无上传入口；失败 toast
- 浏览器直传需桶 CORS（`pnpm s3:ensure-bucket` 会写入）

### 4.7.2 编辑器页面链接（T-50 / `editor-page-links`）

- TipTap inline atom 节点 `pageLink`：attrs `pageId`、`title`；HTML `span[data-page-id]`
- 与 URL `Link` mark 并存；`[[` 经 `@tiptap/suggestion` + ReactRenderer/tippy 弹出同空间页面列表；工具栏「链接」插入 `[[` 触发同一 suggestion
- 点击芯片 → 工作区 `selectPage`（同步 `?page=`）
- viewer 可点跳转，无插入入口
- 断链（T-53 / `broken-link-hints`）：`DocumentEditor` 接 `livePageIds`（工作区全部有效页，含当前页）；`pageId` 不在集合内的芯片加 `kb-page-link--broken`（虚线、删除线、⚠）、`title`/`aria-label`「目标页面已删除」；点击不跳转，经 `onBrokenLink` toast。断链状态按编辑器实例存于 `WeakMap`（`setPageLinkHost`），不用扩展 storage（Tiptap v2 storage 跨实例共享，桌面/移动壳同时挂载会互相覆盖）；列表变化时 `refreshPageLinkViews` 刷新该实例节点视图（不发事务、不触发自动保存）；断链节点原样保留。未传 `livePageIds` 的宿主视为全部有效

### 4.7.2b 代码块语法高亮（T-36 / `editor-code-highlight`）

- TipTap `CodeBlockLowlight` + `lowlight`（白名单 highlight.js 语法）；`StarterKit.codeBlock: false`
- 节点 attrs `language`（默认 `plaintext`）；未知/空经 `normalizeCodeLanguage` 回退
- Web：每个代码块 NodeView 右上角语言 `<select>`；只读显示语言标签；深浅色 token 样式见 `globals.css`

### 4.7.2c Markdown 快捷输入（T-32 / `editor-markdown-shortcuts`）

- 块级/行内 InputRule：StarterKit（标题/列表/引用/分割线/粗斜体/行内代码）+ TaskItem（`[ ]`/`[x]`）+ `KbCodeBlock` 围栏
- `` ```lang `` / `` ~~~lang ``：`getAttributes` 写入 `normalizeCodeLanguage`；清单见 `packages/editor` `MARKDOWN_SHORTCUTS`

### 4.7.2d 表格块（T-35 / `editor-table-block`）

- TipTap `Table` + Row/Header/Cell（`resizable: false`）；`insertDefaultTable` 默认 3×3 含表头
- 入口：Slash `table`；桌面工具栏 Table + 表内增删行/列命令
- 样式：`.kb-prose table` 使用独立网格色（勿用过淡的 `--border`）、表头底；随 `contentJson` 自动保存

### 4.7.3 出链持久化（T-51 / `page-links-persist`）

- `PATCH /pages/:id` 在 body 含 `contentJson` 时：与 `page.update` 同事务解析 TipTap `pageLink.attrs.pageId`，同步 `page_links`（按 `from_page_id` **全删全插**）
- 合法目标：同空间、未软删、且 ≠ 自身；非法目标跳过，不使 PATCH 失败
- 仅更新 title/parent/status/sortOrder 时**不**改写出链
- 历史文档以「下次保存正文」为准写入边（无强制回填）

### 4.7.4 反向链接（T-52 / `backlinks-panel`）

- `GET /pages/:id/backlinks` → `{ backlinks: [{ id, title, updatedAt }] }`；空间成员可读；来源页未软删；按 `title` 升序、`updatedAt` 降序
- Web：RightRail / Mobile Sheet「链接」Tab 接真数据；点击 `selectPage`；空态文案；失败 toast
- 断链芯片样式见 §4.7.2（T-53）；管理页删除确认先查 backlinks，有入链时提示「N 个页面链接到此页，删除后这些链接将显示为断链」，查询失败退回原文案

### 4.8 搜索（T-60 / `search-api`，T-61 / `search-ui`）

- `pages.search_text`：保存时由 `title + "\n" + TipTap 纯文本` 写入；`pg_trgm` GIN；历史行迁移仅回填标题，正文以再次保存为准
- `GET /spaces/:spaceId/search?q=` → `{ results: [{ id, title, parentId, updatedAt, snippet }] }`；成员可读；未软删；空/空白 `q` → `[]`；`ILIKE … ESCAPE '#'`；`LIMIT 50`，`updatedAt DESC`
- `snippet`（T-62 / `search-highlight`）：`lib/search-snippet.ts` `buildSearchSnippet` 从 `left(search_text, 20000)` 的正文部分（首个 `\n` 之后）取首个大小写不敏感命中，命中前 40、总长 ≤120 码点，截断侧加「…」；仅标题命中 / 无正文 / 命中超出前 2 万字 → `null`；纯文本，不含 HTML
- Web：`useSpaceSearch` + 桌面 `TopBar`/`SpaceSearchBox` 下拉结果 → `selectPage`；移动列表顶非空 query 走 API，空 query 回页面树；失败 toast；标题与 `snippet` 经 `HighlightText`（正则转义、`gi` 拆分、`<mark class="kb-search-mark">`，不用 `dangerouslySetInnerHTML`）高亮，摘要最多 2 行；Meilisearch → T-304

### 4.9 通知中心（T-80 / `notifications-core`，T-83 / `notifications-web-ui`）

- 表：`notifications`（已有）；落库入口 `createNotification`（同步 insert；成功后异步邮件入队，见 4.9b）
- `type`：`mention` | `comment_reply` | `page_commented` | `system`（可扩展）
- `payload`：建议 `spaceId` / `pageId` / `commentId` / `href`（深链）
- API（需登录，仅本人）：
  - `GET /notifications?limit=&cursor=` → `{ notifications, nextCursor? }`（`createdAt desc, id desc`；cursor = 上一页末条 id）
  - `GET /notifications/unread-count` → `{ count }`
  - `POST /notifications/:id/read` → `{ notification }`；他人 id → 404；已读幂等
  - `POST /notifications/read-all` → `{ updated }`
- Web：`NotificationsMenu` 顶栏/移动铃铛；未读角标（0 隐藏）；面板列表 + 全部已读；点击标已读并深链（同空间 `selectPage`，否则 `/spaces/:id?page=`）；401 显示登录提示；失败 toast
- 无公开创建通知 HTTP；评论/@ 触发 → T-92（见 4.10b）；偏好 → 4.9a

### 4.9a 通知偏好（T-81 / `notification-preferences`）

- 表：`notification_preferences`（已有；`userId` PK）
- `GET /notifications/preferences` → `{ preferences: { inApp, email, webPush, appPush } }`；无行时合成默认 `inApp/email=true`，push=false（不强制 insert）
- `PATCH /notifications/preferences` `{ email?, inApp? }` upsert；`inApp:false` → 400 `IN_APP_REQUIRED`；响应 `inApp` 恒为 true；T-110 起也接受 `webPush?`（见 4.9c），`appPush` 仍不写
- Web：`/settings/notifications`；入口在桌面/移动头像下拉 `UserMenu`；邮件开关即时 PATCH + toast
- 邮件工人读 `email`（空行当 true）

### 4.9b 通知邮件渠道（T-82 / `notification-email`）

- 队列：BullMQ + `REDIS_URL`；队列名 `notification-email`；job `{ notificationId }`，`jobId=email-<id>` 幂等（禁止 `:`）
- 入队：`createNotification` 成功后 fire-and-forget；门控 = 已验证邮箱 ∧ 偏好 email（无行=true）∧ type ∈ `{mention,comment_reply}`；`REDIS_URL` 空或入队失败只打日志，不回滚站内
- 工人：`pnpm --filter @kb/api worker:notification-email`（生产 `start:worker:notification-email`）；消费 → `sendMail`（`AUTH_EMAIL_DRIVER=log|smtp`）；attempts=5 + 指数退避
- 正文：title + 截断 body + `WEB_ORIGIN` 深链；不贴全文
- 测试开关：`NOTIFICATION_EMAIL_DISABLED=1` 跳过入队
### 4.9c 浏览器通知 Web Push（T-110 / `notification-web-push`）
- 表：`push_devices`（`userId`、`sessionId` 级联、`platform=web`、`provider=webpush`、`token`=订阅 endpoint、`keys`、`disabledAt`；`(provider, token)` 唯一）；`notification_deliveries`（每通知每设备一行：`channel=web_push`、`status=sent|skipped|failed`、`reason`、`attempts`）。T-200/T-201 App Push 复用两表
- API（需登录，仅本人）：
  - `GET /push/config` → `{ webPush: { vapidPublicKey } | null }`（未配置 VAPID 为 null）
  - `POST /push/devices` `{ platform:"web", provider:"webpush", token, keys:{p256dh,auth} }` → 201 `{ device }`；按 `(provider, token)` upsert，同订阅换账号改绑到当前用户与会话
  - `GET /push/devices` → `{ devices }`（含 `currentSession`：是否绑定本次请求的会话；Web 判断「本浏览器已开启」需为 true，否则提示「在此浏览器开启」重新注册以改绑到新会话）；`DELETE /push/devices/:id` → 204；他人或不存在 → 404
  - 响应**从不**返回 `token` / `keys`
- endpoint 校验（`@kb/shared` `isAllowedPushEndpoint`）：仅 https、无端口与账号密码；主机 ∈ `fcm.googleapis.com`、`updates.push.services.mozilla.com`、`web.push.apple.com` 或 `*.notify.windows.com`
- 偏好 `webPush`：用户级总开关（无行=false）；`PATCH /notifications/preferences` 接受 `webPush`
- 扇出：`createNotification` → `fanOutNotification`（邮件 4.9b + 推送）；推送门控 = 未设 `NOTIFICATION_PUSH_DISABLED` ∧ type ∈ `{mention, comment_reply}` ∧ VAPID 已配置 ∧ `webPush` ∧ 有可用设备；入队 BullMQ `notification-push`（`jobId=push-<id>`），失败只打日志
- 入队在请求内执行：生产者 Redis 连接 `maxRetriesPerRequest: 1`、`enableOfflineQueue: false`，单次入队上限 2 秒（邮件同）；工人连接保持无限重连
- 工人：`worker:notification-push`；发送前重读偏好与设备；每台设备在事务内 `SELECT … FOR UPDATE` 锁行后重读归属（同一用户、未停用）、会话有效期与密钥再发送，改绑（注册 upsert）与登出（级联删除）需等发送结束；已改绑记 `skipped/device_changed`；单次发送超时 10 秒（走可重试分支）；会话已过期 → 删除设备记 `skipped/session_expired`；404/410 → 停用设备记 `skipped/invalid_subscription`；429/5xx/网络 → 抛错由 BullMQ 重试，重试时跳过已 `sent` 设备；其他 4xx → `failed` 不重试
- 内容：`{ title, body:「页面标题≤40」+摘要≤60, href: notificationDeepLink, tag: page:{pageId} }`
- Web：`public/sw.js`（`push` / `notificationclick` 同源校验 / `pushsubscriptionchange` 重新注册；无 fetch 拦截）；`/settings/notifications`「浏览器通知」开关 +「在此浏览器开启」；Capacitor 壳、无 Push API、权限 denied、未配置时显示原因并禁用

### 4.10 整页评论（T-90 / `page-comments`）

- 表：`comments`（已有）；MVP **整页**锚点（无 blockId）；仅一层回复（`parent` 必须为根评论）
- `GET /pages/:id/comments` → `{ comments: CommentThread[] }`（根 `createdAt asc`，含 `replies` + `mentions`）；空间成员可读
- `POST /pages/:id/comments` `{ body, parentId?, mentionedUserIds? }` → `{ comment }`；任意成员（含 viewer）可写；非法 parent → 400 `INVALID_PARENT`
- Web：`CommentsPanel` 接 RightRail / Mobile Sheet「评论」；发表根评论与回复；失败 toast
- 已解决（T-94 / `comment-resolve`）：`comments.resolved_at` / `resolved_by_id`（→ users，`SET NULL`），只用于根评论；`PublicComment.resolvedAt` / `resolvedBy`（回复恒 null）
  - `POST /comments/:id/resolve`、`POST /comments/:id/reopen` → `{ comment }`（根评论，不含 replies），幂等（已解决再解决保留首次解决人/时间）
  - 校验顺序：评论不存在或页面软删 / 非成员 → 404；回复 → 400 `NOT_THREAD_ROOT`；非根评论作者且非 editor/admin → 403
  - 回复已解决线程：`POST /pages/:id/comments` 同事务清空根评论解决状态（任何成员回复都会重新打开）
  - 面板：已解决线程默认隐藏，「已解决 N 条 · 显示/隐藏」；显示时虚线弱化 + 「已解决 · 解决人 · 相对时间」；按钮可见性 = 根作者或 `canEdit`（服务端为准）

### 4.10a 结构化 @（T-91 / `mentions`）

- 表：`comment_mentions (comment_id, user_id)` UNIQUE；FK → comments / users
- `POST` `mentionedUserIds`：去重；**忽略作者自己**与非本空间成员（非法 id 不使整单失败）；写入 join 行
- `PublicComment.mentions: { id, displayName }[]`；列表/创建响应带回
- 正文：TipTap `userMention` 节点（attrs `userId` / `label`）+ `@` suggestion（空间成员）；随 `contentJson` 保存；viewer 只读不可新插
- Web：`CommentsPanel` 输入 `@` 选成员；展示 mention chip

### 4.10b 评论/@ → 通知（T-92 / `mention-comment-notify`）

- 入口：仅 `createNotification` / `safeCreateNotification`（失败 try/catch，不回滚评论/页面写）
- 评论 POST 成功后：对合法 mentions 发 `type=mention`；有 `parentId` 且父作者≠自己 → `type=comment_reply`；payload `{ spaceId, pageId, commentId }`
- 页面 PATCH `contentJson`：新旧 JSON 的 `userMention` **差集** → 过滤成员且≠作者 → `mention`；payload `{ spaceId, pageId }`（无 commentId）
- 邮件扇出由 `createNotification` → 4.9b 处理；站内不按偏好过滤（站内常开）
- 页面被评论（T-93 / `page-commented-notify`）：**仅根评论**；接收人 = {`pages.created_by_id`, `pages.updated_by_id`} 去重 − 评论人 − 本条合法 @ 的人，再过滤为当前空间成员（`resolvePageOwnerRecipients`，查询失败按空集处理）；`type=page_commented`，标题 `{评论人} 评论了「{页面标题≤40}」`，正文为 120 字摘要，payload `{ spaceId, pageId, commentId }`；**只站内**（不在 `EMAIL_NOTIFICATION_TYPES`）

### 4.11 页面版本快照（T-100 / `page-versions-snapshot`）

- 表：`page_versions`（已有）；回滚 → T-102
- 触发（`PATCH /pages/:id`，同请求最多一条，与页面更新同事务）：
  - 请求含 `contentJson`；或
  - `status` 变为 `published` 且原状态不是 `published`
- 字段：当时的 `title`、`contentJson`、`createdById`（当前用户）
- 仅改 title/parent/sortOrder：不写版本；对已 `published` 再 PATCH `published`：不额外写
- 合并与保留（T-103 / `page-version-retention`，`lib/page-versions.ts`）：
  - 列 `kind`（`edit|publish|restore`，CHECK 约束；存量迁移为 `edit`）、`updated_at`（内容最后写入时间，存量回填 `= created_at`）
  - 正文保存：最新版本若 `kind=edit` 且同一作者且 `now - created_at < 10 分钟` → 更新该行 `title`/`contentJson`/`updated_at`；否则新增 `edit`。窗口按创建时间计，不滑动
  - 状态变为 `published` → 新增 `publish`（不合并）；回滚两条均为 `restore`
  - 每次**新增**后同事务截断：只保留该页 `created_at desc, id desc` 前 `PAGE_VERSION_RETENTION = 50`；合并不截断；回滚两条写完后截断一次。删除不可恢复
  - 存量清理：`pnpm --filter @kb/api versions:prune`（dry-run）/ `--apply`（见 OPS §4.3）
- 水平越权套件：`services/api/src/routes/authz.integration.test.ts`（T-70）；非成员空间资源多为 404

### 4.11a 版本列表与预览（T-101 / `page-versions-ui`）

- `GET /pages/:id/versions` → `{ versions: [{ id, title, createdAt, updatedAt, createdBy: { id, displayName, avatarUrl } }] }`；`createdAt desc, id desc`；`LIMIT PAGE_VERSION_RETENTION`（50，与保留数一致）；面板显示 `updatedAt`；成员可读；非成员 404；无 `contentJson`
- `GET /pages/:id/versions/:versionId` → `{ version: { id, pageId, title, contentJson, createdAt, createdBy } }`；须属于该页；否则 404
- Web：`VersionsPanel` 接 RightRail / Mobile Sheet「版本」；点击打开 Dialog 只读预览（`PageBodyEditor editable={false}`）；失败 toast

### 4.11b 版本回滚（T-102 / `page-version-rollback`）

- `POST /pages/:id/versions/:versionId/restore` → `{ page }`；`editor|admin`；viewer 403；非成员/错 version 404
- 同事务：① 快照当前 tip → ② 写页为历史 `title`/`contentJson`（刷新 `searchText`、出链）→ ③ 快照回滚后状态；不改既有历史行
- Web：预览 Dialog「回滚到此版本」+ `ConfirmDialog`；成功 toast + 刷新正文/版本列表；viewer 不展示按钮

### 4.11c 工作区首页（T-25 / `workspace-home`）

- `GET /home`（需登录，数据只属于本人）→ `{ recentPages, commentedPages }`，每项 `{ id, title, spaceId, spaceName, at }`，各 `LIMIT 10`，`at DESC`
- 两组都只含：本人当前是成员（`JOIN space_members`）、`spaces.archived_at IS NULL`、`pages.deleted_at IS NULL`
- `recentPages`：本人对该页的最近活动时间 = max(本人写入的 `page_versions.updated_at`（T-103 起；合并保存会推进它）、本人创建页的 `pages.created_at`、本人为最后更新人时的 `pages.updated_at`)；他人修改不会把页面带入，也不会把已有项挤出
- `commentedPages`：`comments.author_id = 本人`（含回复），按本人在该页最近一次评论时间；仅被 @ 不计入
- 索引（迁移 `20261203033442_home_feed_indexes`）：`page_versions(created_by_id, created_at)`、`comments(author_id, created_at)`。**注意**：`prisma migrate dev` 会顺带提议删除手写的 `pages_search_text_trgm_idx`（不在 schema 中），生成迁移时必须删掉这一句
- Web `/`：首页（不再重定向 `/spaces`），并行请求 `getHome` / `listSpaces` / 未读数 / `listNotifications({ limit: 20 })`（前端取前 5 条未读）；通知点击与顶栏共用 `lib/notifications.ts`（`notificationDeepLink`、`markNotificationReadQuietly`）

### 4.12 规划中（按 TASKS 分期）

一期任务已全部落地（版本保留截断 T-103 见 §4.11）。第 2 期各功能的技术方案见 [TECH_DESIGN_PHASE2.md](./TECH_DESIGN_PHASE2.md)。

具体路径在对应 OpenSpec change 的 design 中细化，落地后回写本文对应章节。

---

## 5. 关键序列

### 5.1 邮箱注册并登录

```text
Client                API                     DB / Mail
  │  POST /auth/register  │                      │
  │──────────────────────>│  upsert user(unverified)
  │                       │  challenge + send code │
  │  201 { email }        │                      │
  │<──────────────────────│                      │
  │  POST /auth/verify-email                     │
  │──────────────────────>│  consume code        │
  │                       │  set emailVerifiedAt │
  │                       │  create session      │
  │  200 + Set-Cookie     │                      │
  │<──────────────────────│                      │
  │  GET /auth/me (+Cookie)                      │
  │──────────────────────>│  resolve session     │
  │  200 { user }         │                      │
  │<──────────────────────│                      │
```

### 5.2 GitHub OAuth（已实现，密钥可选）

```text
Client → GET /auth/github → GitHub authorize
       ← redirect callback?code&state
API: verify state → token → profile(email required)
     → upsert user + oauth_accounts → Set-Cookie
     → 302 WEB_ORIGIN/auth/callback
```

### 5.3 页面保存（T-30 / `editor-json-autosave`；体验打磨 T-131）

```text
Editor onChange → 防抖 ≈800ms → PATCH /pages/:id { contentJson?, title? }
API: requireUser + space role ≥ editor
   → 写 pages.content_json / title，刷新 updatedBy
   → 200
单飞：保存进行中的后续编辑合并进 pending；成功结束后再发合并结果（不丢草稿）
失败 → toast（节流）+ 状态「保存失败，可重试」+ 显式重试；browser online 时若有 pending/error 再试一次
切页 → flush 未保存草稿
viewer → editable=false，不发起 autosave（API 仍 403）
大页（约 <200 块，NF-01）→ 打开路径避免额外同步阻塞；正文 onChange 用 startTransition 排队保存
```

冲突策略 MVP：后写覆盖 + 版本可回滚（PRD NF-05；快照 → T-100）。出链/入链见 §4.7.3–4.7.4；断链提示 → T-53。

---

## 6. 会话与安全

| 项 | 设计 |
|---|---|
| Cookie | `HttpOnly`、`SameSite=Lax`、`Secure`（生产）、可选 `Domain`（共父域） |
| 三端 | Browser / Tauri / Capacitor 共用 Session Cookie 机制；各客户端 Cookie jar 隔离，需各自登录（F-SYNC-01；矩阵见 [OPS §1.4](./OPS.md)） |
| 开发 | 默认同源 `/api` 代理；直连跨站 API 且无 `COOKIE_DOMAIN` → 失败配置 |
| 生产 | 优选同域网关反代；或 `app.` + `api.` 共父域 + `COOKIE_DOMAIN` |
| Token | 随机不透明串；库内仅存 SHA-256 |
| 密码 | argon2id；不可逆 |
| 验证码 | 哈希存储；TTL 10min；尝试/发送限流 |
| 邮件驱动 | `AUTH_EMAIL_DRIVER=log\|smtp`；生产用 smtp |
| XSS | 优先 JSON 渲染；评论等文本节点转义；外链仅 http(s)（T-130 / [`SECURITY.md`](./SECURITY.md)）；若将来 HTML 出口再消毒 |
| 授权 | 空间角色服务端强制；禁止信前端 |

---

## 7. 前端壳

| 端 | 说明 |
|---|---|
| Desktop `md+` | `AppShell`：树 + 编辑器 + 可折叠右栏（A/C） |
| Mobile `<md` | `MobileShell`（T-120）：真数据列表/搜索 → 详情 → Sheet（评论/链接/版本）；`?page=` 异步就绪后进详情；返回列表不清选中 |
| Desktop 壳 | `apps/desktop` Tauri 2（T-122）：`KB_WEB_URL` 默认 `http://localhost:3000`；外链系统浏览器；会话见 OPS §1.4 |
| Mobile 壳 | `apps/mobile` Capacitor 7（T-123）：同 `KB_WEB_URL`；`android/` 已脚手架；iOS 需本机 `cap add ios`；无 SDK 时用窄视口验 `MobileShell`；Push → T-204；会话见 OPS §1.4 |
| 视觉 | Apple Notes 向；见 `.superdesign/design-system.md` |
| 交互规范 | 见 [WEB_UI.md](./WEB_UI.md)；确认类操作禁止 `window.confirm`，用 `ConfirmDialog` |

认证页：`/login`、`/register`、`/auth/callback`。空间页 `/spaces` 未登录时跳转登录（带 `next`）。

---

## 8. 环境与部署指针

- 变量清单与运维：[`OPS.md`](./OPS.md)
- CI / CodeRabbit：[`CI_GITHUB.md`](./CI_GITHUB.md)
- Compose：`pnpm start` / `pnpm docker:up` 起 postgres + redis + minio（`pgsty/silo`；官方 MinIO 镜像已下架）

---

## 9. 开放问题（设计级）

1. ~~生产 Web/API 是否共父域（影响 Cookie `Domain`）~~ → T-124：两种均可；开发同源代理；生产优选同域网关，或共父域 + `COOKIE_DOMAIN`（OPS §1.4）
2. ~~中文搜索：`pg_trgm` vs 分词扩展~~ → T-60 已定：`pg_trgm` + `ILIKE`（去掉用户通配符）；分词/Meilisearch 二期
3. ~~MVP 评论锚点：整页 vs 块级~~ → T-90 已定整页；块级/已解决 → T-94  

---

## 10. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.3 | 2026-12-03 | T-110：§4.9c Web Push（设备表、投递记录、推送工人、Service Worker） |
| v0.2 | 2026-12-01 | T-124：三端 Cookie 矩阵与生产共域/网关 closure |
| v0.1 | 2026-11-25 | 初稿：对齐 monorepo、Prisma、已落地 auth、规划 API 与序列；补 Phase 0 T-01 |
