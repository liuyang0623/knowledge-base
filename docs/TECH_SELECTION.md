# 技术选型文档

| 项 | 内容 |
|---|---|
| 产品 | Knowledge Base |
| 文档版本 | v0.1 |
| 状态 | 草案 |
| 创建日期 | 2026-11-25 |
| 依据 | [PRD v0.2](./PRD.md) |
| 目标读者 | 开发、评审、后续实现 |

---

## 1. 选型原则

1. **一人～小团队可交付**：优先成熟、文档全、TS 友好的方案。  
2. **Web 为事实标准**：编辑器与复杂交互只维护一套 Web 实现；PC/移动以壳复用。  
3. **块文档优先**：正文存 JSON，服务搜索、链接、版本与多端渲染。  
4. **通知可扩展**：业务只发事件；渠道（站内 / 邮件 / Push / IM）可插拔。  
5. **MVP 少组件**：能用 PostgreSQL 解决的，不上第二套中间件；二期再按痛点加。  
6. **授权可商用**：核心栈以 MIT/Apache 或可接受的商业条款为主；编辑器避开 GPL 主路径（见 3.3）。

---

## 2. 总体架构

```text
┌─────────────┐  ┌──────────────┐  ┌────────────────┐
│  apps/web   │  │ apps/desktop │  │  apps/mobile   │
│  Next.js    │  │ Tauri + Web  │  │ Capacitor+Web  │
└──────┬──────┘  └──────┬───────┘  └────────┬───────┘
       │                │                     │
       └────────────────┼─────────────────────┘
                        │ HTTPS / JSON API
                        ▼
              ┌─────────────────────┐
              │   services/api      │
              │  Node + TS          │
              └─────────┬───────────┘
         ┌──────────────┼──────────────┐
         ▼              ▼              ▼
   PostgreSQL        Redis         对象存储
   (主数据/搜索)    (队列/缓存)    (图片/附件)
         │
         └──▶ 邮件 SMTP /（二期）Push 适配器
```

| 层级 | 选型 | 职责 |
|---|---|---|
| Web 应用 | Next.js（App Router）+ React 19 + TypeScript | 主 UI、SSR/路由、调用 API |
| 共享包 | pnpm monorepo + `packages/*` | 编辑器、UI、类型、API client |
| 桌面 | Tauri 2 | 系统窗口、可选本地能力；加载同一套前端 |
| 移动 | Capacitor 7 | WebView 壳；二期接 Push 插件 |
| API | Node.js 22 LTS + Fastify（或 Hono） | REST（+ 后期 SSE）；鉴权、业务、通知扇出 |
| ORM | Prisma | Schema、迁移、类型安全访问 |
| DB | PostgreSQL 16 | 业务数据 + MVP 全文搜索 |
| 缓存/队列 | Redis 7 | 会话可选、邮件/Push 异步队列 |
| 文件 | S3 兼容（MinIO 本地 / 云 OSS） | 图片与附件 |
| 部署 | Docker Compose → 单机/云主机 | MVP 简单可运维 |

---

## 3. 前端与编辑器

### 3.1 Web 框架：Next.js + React + TypeScript

| 项 | 结论 |
|---|---|
| **选型** | **Next.js 15（App Router）** + React + TypeScript |
| **理由** | 路由/布局成熟；便于后续 SEO 公开页；与 React 编辑器生态一致；全栈学习路径顺滑 |
| **备选** | Vite + React Router（更轻，但要自建更多工程化）；Nuxt（若团队主 Vue 再评） |
| **不选** | 纯 CSR 无框架：知识库路由与权限页多，长期成本更高 |

**UI**：Tailwind CSS + 轻量组件（shadcn/ui）。知识库重信息密度，避免重型企业组件库绑架交互。

**状态**：

- 服务端/URL 状态优先  
- 客户端：React Query（TanStack Query）拉列表与通知  
- 编辑器内状态由 Tiptap 持有，防抖保存走 API  

### 3.2 编辑器：Tiptap

| 项 | 结论 |
|---|---|
| **选型** | **Tiptap v2/v3（基于 ProseMirror）** |
| **存储** | ProseMirror/Tiptap **JSON** 为主；只读场景可派生 HTML |
| **理由** | 块编辑、Slash、Mention、自定义 Node 友好；协作可接 Yjs（二期）；授权 MIT 核心 |
| **备选** | Lexical（性能好，生态/块库需更多自研）；CKEditor 5（协作强但授权与包体更重，偏传统文档） |
| **不选作主编辑器** | **TinyMCE**（HTML 向、GPL/商业；不适块知识库主模型）；Quill（偏轻量评论）；wangEditor（维护与块能力不足） |

MVP 扩展清单（建议）：

- StarterKit（段落/标题/列表等）  
- Placeholder、Link、Image  
- TaskList、CodeBlock  
- Mention（用户）  
- 自定义 `pageLink`（或用 Link + 协议约定）支撑 `[[页面]]`  
- Slash command（P1，可用开源扩展或自研菜单）

### 3.3 桌面：Tauri 2

| 项 | 结论 |
|---|---|
| **选型** | **Tauri 2** |
| **理由** | 体积与内存优于 Electron；前端仍是 Web；Rust 侧仅薄封装 |
| **备选** | Electron（生态更大，包更大） |
| **MVP 范围** | 窗口加载 Web（开发期指本地/线上 URL；发布可打静态资源）；系统开外部链接；不做复杂离线同步 |

### 3.4 移动：Capacitor

| 项 | 结论 |
|---|---|
| **选型** | **Capacitor** 包装同一 Web |
| **理由** | 与「Web 为核心」一致；二期 Push 插件路径清晰 |
| **备选** | 先做 **PWA** 验证移动浏览，再上架壳；Flutter/RN 需重做编辑器，否决为编辑主路径 |
| **MVP 范围** | 浏览、搜索、评论、轻编辑；深编辑不阻桌面 |

---

## 4. 后端与数据

### 4.1 运行时与 HTTP 框架

| 项 | 结论 |
|---|---|
| **选型** | **Node.js 22 LTS** + **TypeScript** + **Fastify** |
| **理由** | 与前端同语言；Fastify 性能与 schema 校验好；插件生态够用 |
| **备选** | Hono（更轻，边缘友好）；NestJS（企业分层重，小团队偏早）；Go（网关期再考虑，非 MVP） |

API 风格：

- REST：`/api/v1/...`  
- 校验：Zod（与前端共享 `packages/shared`）  
- 文档：OpenAPI（scalar / swagger）二期补全亦可，MVP 至少 Markdown 接口表  

### 4.2 ORM 与数据库

| 项 | 结论 |
|---|---|
| **ORM** | **Prisma** |
| **DB** | **PostgreSQL 16** |
| **理由** | 迁移清晰、类型生成、关系（空间-页面-成员）表达自然；`tsvector` 可撑 MVP 搜索 |
| **备选** | Drizzle（SQL 感更强）；MySQL（可，但全文与 JSON 体验略逊 PG） |

核心实体（选型级，非最终 DDL）：

- `users` / `sessions`  
- `spaces` / `space_members`  
- `pages`（`parent_id`、`content_json`、`status`）  
- `page_links`（出链/反向链接）  
- `comments`  
- `page_versions`  
- `notifications` / `notification_preferences`  
- `push_devices`（二期）  
- `files`  

### 4.3 缓存与异步

| 项 | 结论 |
|---|---|
| **选型** | **Redis 7** + 简单队列（MVP：BullMQ 或轻量 `RPOP` 工人进程） |
| **用途** | 邮件/Push 异步投递、限流、可选会话  
| **不做** | MVP 不上 Kafka/RabbitMQ  

### 4.4 对象存储

| 项 | 结论 |
|---|---|
| **选型** | **S3 API**（本地 MinIO，生产阿里云 OSS / Cloudflare R2 等） |
| **理由** | 上传预签名、私有读、多环境一致  
| **策略** | 图片经鉴权或短时签名 URL；限制 MIME 与大小  

### 4.5 搜索

| 阶段 | 选型 |
|---|---|
| **MVP** | PostgreSQL 全文（`tsvector` + 中文可考虑简单分词策略或 `pg_trgm` 兜底） |
| **二期** | **Meilisearch**（部署简单、中文体验通常更好）或 Elasticsearch（更重） |

保存页面时更新搜索索引字段；删除/权限变更同步过滤。

---

## 5. 认证与安全

| 项 | 结论 |
|---|---|
| **认证** | **Session + HttpOnly Cookie**（优先）；或 JWT 存 Cookie。三端同源/网关下发 Cookie；移动 WebView 注意 Cookie 策略 |
| **密码** | argon2 / bcrypt |
| **授权** | 空间角色：`admin` / `editor` / `viewer`；服务端强制校验，不信任前端 |
| **XSS** | 富文本/HTML 展示消毒（如 isomorphic-dompurify）；优先用编辑器 JSON 渲染 |
| **CSRF** | Cookie 方案下 SameSite + CSRF Token 或双重 Cookie |
| **密钥** | 仅环境变量；禁止提交 `.env` |

OAuth（GitHub/微信登录）列为二期，不阻塞 MVP。

---

## 6. 通知与推送

与 PRD §5.6 对齐。

```text
Domain Event (mention / comment_reply / ...)
        │
        ▼
 notification_records (站内必落库)
        │
        ├── in_app      （读列表）
        ├── email       （SMTP 适配器，MVP）
        ├── web_push    （P1）
        ├── app_push    （二期：APNs / FCM或厂商/服务商）
        └── im_*        （三期：企微等）
```

| 渠道 | 技术选型 | 分期 |
|---|---|---|
| 站内 | DB 表 + 未读计数；可选 SSE 刷新 | MVP |
| 邮件 | Nodemailer + SMTP，或 Resend / 阿里云邮件推送 | MVP |
| Web Push | Web Push API + VAPID；服务端 `web-push` | P1 |
| App Push | Capacitor Push Notifications；服务端接 APNs；Android 用 FCM 或极光/个推等 | 第 2 期 |
| 企微/飞书/钉钉 | 官方应用机器人/消息 API | 第 3 期 |
| 微信个人 | 认证服务号模板或小程序订阅消息 | 第 3 期可选 |

**成本**：官方推送通道通常不按条计费；国内高到达率可能产生推送服务商费用。选型默认「可替换适配器」，避免写死某一家 SDK 到业务层。

---

## 7. 工程与仓库

### 7.1 Monorepo

| 项 | 结论 |
|---|---|
| **工具** | **pnpm workspace** + Turborepo（可选） |
| **结构** | 已预建目录，建议落实为： |

```text
knowledge-base/
├── apps/
│   ├── web/          # Next.js
│   ├── desktop/      # Tauri
│   └── mobile/       # Capacitor
├── packages/
│   ├── editor/       # Tiptap 封装
│   ├── ui/           # 共享组件
│   ├── shared/       # Zod schema、类型、深链工具
│   └── api-client/   # 可选
├── services/
│   └── api/          # Fastify API
├── docs/
└── docker-compose.yml
```

### 7.2 质量与 CI

| 项 | 选型 |
|---|---|
| Lint/Format | ESLint + Prettier |
| Test | Vitest（单测）+ 关键 API 集成测（MVP 覆盖鉴权与页面 CRUD） |
| CI | GitHub Actions：`lint` + `test` + `build` |
| 环境 | `.env.example`；`dev` / `staging` / `prod` |

### 7.3 部署（MVP）

| 项 | 选型 |
|---|---|
| 容器 | Docker Compose：`api` + `web` + `postgres` + `redis` + `minio` |
| 反向代理 | Caddy 或 Nginx；HTTPS |
| 备份 | PostgreSQL 定时 `pg_dump` |

Vercel 仅适合前置 Web 静态/SSR；带私有 PG 与上传时，**API 与 DB 建议同机房/同 Compose**，避免复杂拆分。

---

## 8. 方案对比摘要（决策表）

| 决策点 | 采用 | 落选（主要原因） |
|---|---|---|
| 主 UI | Next.js | Flutter 三端重写编辑器成本过高 |
| 编辑器 | Tiptap | TinyMCE 偏 HTML/GPL；CKEditor 偏重授权；Lexical 更费自研 |
| 桌面 | Tauri 2 | Electron 体积与内存 |
| 移动 | Capacitor | RN/Flutter 与 Web 编辑器双栈 |
| API | Node + Fastify | Nest 过重；纯 Server Actions 不便三端壳共用 |
| DB | PostgreSQL + Prisma | Mongo 不利于强关系与树；无 ORM 易乱 |
| 搜索 MVP | PG 全文 | 过早上 ES 运维重 |
| 共编 MVP | 后写覆盖 + 版本 | 过早上 Yjs 增加复杂度 |
| 通知 MVP | 站内 + 邮件 | 过早绑微信资质 |

---

## 9. 分期落地与依赖

| 阶段 | 技术交付 | 依赖 |
|---|---|---|
| M0 | 仓库、Compose、CI 空壳、选型定稿 | — |
| M1 | API 用户/空间/页面 CRUD；Web 编辑器读写 JSON | PG、对象存储 |
| M2 | 搜索、`page_links`、角色鉴权 | PG 索引 |
| M3 | 评论、@、版本；通知中心 + 邮件队列 | Redis、SMTP |
| M4 | Tauri / Capacitor 壳指向同一后端 | 证书、包名 |
| M6（二期） | Push Token、APNs/Android、深链 | 苹果账号、推送通道 |

实时协同（Yjs + Tiptap Collaboration）与 Meilisearch 默认进入**第 2 期**评估，不阻塞 MVP。

---

## 10. 开放技术问题

1. API 最终用 **Fastify** 还是 **Hono**？（默认 Fastify）  
2. 中文搜索 MVP：仅 `pg_trgm` + ILIKE，还是引入简易分词扩展？  
3. 会话：纯 Cookie Session 表，还是 Redis Session？  
4. 二期 Android Push：自接厂商 vs 极光/个推？（产品开放问题，技术需预留适配器）  
5. Monorepo 是否上 Turborepo，或先 pnpm scripts？

---

## 11. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.1 | 2026-11-25 | 初稿：对齐 PRD v0.2 的块知识库、三端、通知与 Push 分期 |

---

**下一步**：确认本文开放问题 → 输出详细设计 `docs/TECH_DESIGN.md`（表结构、API 列表、目录约定、序列图）→ 初始化 `services/api` 与 `apps/web` 可运行骨架。
