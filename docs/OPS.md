# 环境与运维约定

| 项 | 内容 |
|---|---|
| 文档版本 | v0.5 |
| 日期 | 2026-12-01 |
| 关联 | [TASKS](./TASKS.md) T-03 / T-124 / T-133 / T-130 / T-132、[MVP_ACCEPTANCE](./MVP_ACCEPTANCE.md)、[SECURITY](./SECURITY.md)、[TECH_DESIGN](./TECH_DESIGN.md)、[CI_GITHUB](./CI_GITHUB.md)、NF-06 |

---

## 1. 环境变量

### 1.1 来源

| 文件 | 用途 |
|---|---|
| 根目录 `.env.example` | 全栈变量清单（可复制为 `.env`） |
| `services/api/.env.example` | API 进程实际加载（Prisma / Fastify） |
| **勿提交** `.env` / `services/api/.env` | 含密钥；已在 `.gitignore` |

生产：写入平台 Secrets / 密钥管理，不进镜像层与 Git。

### 1.2 分组说明

| 分组 | 关键变量 | 备注 |
|---|---|---|
| 数据库 | `DATABASE_URL` | Compose 默认 `postgresql://kb:kb@localhost:5432/knowledge_base` |
| Redis | `REDIS_URL` | 通知邮件队列（BullMQ，T-82）；缺省则跳过入队 |
| API | `API_HOST` `API_PORT` `CORS_ORIGIN` `WEB_ORIGIN` | 回调与 CORS |
| Session | `SESSION_SECRET` `SESSION_COOKIE_NAME` `SESSION_TTL_DAYS` `COOKIE_SECURE` `COOKIE_DOMAIN` | 生产必须换 `SESSION_SECRET`；`COOKIE_SECURE=true`；`COOKIE_DOMAIN` 仅共父域时设置 |
| 邮件 | `AUTH_EMAIL_DRIVER` `SMTP_*` | 本地可用 `log`；生产 `smtp` |
| Web Push | `VAPID_PUBLIC_KEY` `VAPID_PRIVATE_KEY` `VAPID_SUBJECT` `NOTIFICATION_PUSH_DISABLED` | T-110；`npx web-push generate-vapid-keys` 生成；**写入 `services/api/.env`**（API 与推送工人都读这里，根 `.env` 不会被加载）；留空则浏览器通知不可用；公钥经 `GET /push/config` 下发，换密钥无需重建 Web |
| GitHub | `GITHUB_CLIENT_ID` `GITHUB_CLIENT_SECRET` `GITHUB_CALLBACK_URL` | 空则 OAuth 返回 503；壳内非 localhost Web 源优先用邮箱密码登录（见 §1.4） |
| 对象存储 | `S3_*`（含 `S3_MAX_UPLOAD_BYTES`、TTL） | **T-40 上传必填**；缺省或不可达 → API `503 STORAGE_UNAVAILABLE` |
| Web | `NEXT_PUBLIC_API_URL` | **开发期必须留空**，走 Next rewrite 同源 `/api`（三端 Cookie 基线） |
| Desktop / Mobile 壳 | `KB_WEB_URL` | 可选；默认 `http://localhost:3000`；真机用局域网 IP；Android 模拟器常用 `http://10.0.2.2:3000`；见 `apps/desktop` / `apps/mobile` README |

### 1.3 本地最小启动

一键（推荐）：

```bash
pnpm install   # 首次
pnpm start     # scripts/dev.sh：Compose(postgres+redis+minio) → 建桶 → migrate → Web+API
# 演示（含种子，T-132）：pnpm demo
```

分步：

```bash
# 基础设施（Postgres + Redis + MinIO/SILO）
pnpm docker:up
pnpm s3:ensure-bucket   # 需 .env 中 S3_*；也可依赖 start 自动建桶

cp .env.example .env
cp services/api/.env.example services/api/.env   # 或沿用已有本地 .env

pnpm install
pnpm db:generate
pnpm db:deploy

pnpm dev    # 仅 Web :3000 + API :4000

# 另开终端：通知邮件工人（需 Redis；本地 AUTH_EMAIL_DRIVER=log 即可）
pnpm dev:worker:notification-email
# 另开终端：浏览器推送工人（T-110；需 Redis 与 VAPID_*）
pnpm dev:worker:notification-push

# 另开终端：桌面壳（需 Rust；默认加载 http://localhost:3000）
pnpm dev:desktop
# KB_WEB_URL=http://127.0.0.1:3000 pnpm dev:desktop

# 另开终端：移动壳（需 Xcode 或 Android SDK；否则用浏览器窄视口）
pnpm --filter @kb/mobile run check
pnpm dev:android   # Android Studio
pnpm dev:ios       # Xcode（需先 cap add ios + CocoaPods）
# 或 pnpm dev:mobile（有 android/ 时优先 Android）
```

`pnpm start` 可选跳过：`SKIP_DOCKER=1`、`SKIP_MIGRATE=1`、`SKIP_MINIO=1`、`SKIP_S3_BUCKET=1`。  
**默认 `pnpm start` 不灌演示种子**；演示用 `pnpm demo`（见 §1.5）。

### 1.5 演示环境与种子（T-132）

一键（Compose 依赖 + migrate + **幂等种子** + Web/API）：

```bash
pnpm demo
# 跳过种子：SKIP_SEED=1 pnpm demo
# 仅种子（库已就绪）：pnpm db:seed
```

| 项 | 值 |
|---|---|
| 管理员 | `demo@example.com` / `demo-password-123` |
| 编辑者 | `demo-editor@example.com` / `demo-password-123` |
| 空间 | slug `demo`（Demo Knowledge Base） |
| 页面树 | `Demo Home` → `Getting Started` → `Deep Dive`；另有 `FAQ`、`Roadmap`（共 ≥5 页） |
| 搜索词 | `demoseedkw`（写在 Demo Home） |
| 互链 | Demo Home → Deep Dive（`pageLink`） |

说明：凭证仅用于本地演示，**禁止用于生产**。种子可重复执行（按 email / slug / 标题幂等）。清理：删除对应用户与 `slug=demo` 空间，或重建 Docker 数据卷 `.docker-data/`。与验收清单关系见 [`MVP_ACCEPTANCE.md`](./MVP_ACCEPTANCE.md)。

桌面壳（T-122）：本机需 Rust（`rustc`/`cargo`）与 [Tauri 前置依赖](https://v2.tauri.app/start/prerequisites/)。无工具链时 `pnpm dev:desktop` 非 0 退出并提示安装。外链走系统浏览器。详见 `apps/desktop/README.md`。

移动壳（T-123）：Capacitor 7 加载同一 Web。需完整 Xcode（+ CocoaPods）或 Android Studio/SDK；仅有 Command Line Tools 不够开 iOS。无原生 SDK 时用 Chrome 设备模式验证 `MobileShell`（见 `apps/mobile/README.md`）。`pnpm dev:mobile` 在无 SDK 时非 0 退出（不假成功）。Push → T-204。三端 Cookie → §1.4（T-124）。

### 1.4 三端 Cookie / 会话矩阵（T-124 / F-SYNC-01）

**含义**：浏览器、Tauri、Capacitor 共用同一套服务端 Session + HttpOnly Cookie（`kb_session`）与同一 API；**不是**共享 Cookie jar——各端需各自登录一次。

**推荐开发路径（默认）**：壳只加载 Web（`KB_WEB_URL`）→ Web 请求同源 `/api/*`（`NEXT_PUBLIC_API_URL` 为空）→ Next rewrite 到 Fastify。Cookie 由 Web 源宿主种下，`SameSite=Lax`、开发 `COOKIE_SECURE=false`。

| 场景 | Web 源 | API 访问 | Cookie 预期 |
|---|---|---|---|
| 浏览器 / Tauri | `http://localhost:3000` | 同源 `/api` 代理 | 登录后 `me` / `/spaces` 成功；登出后 `me` → 401 |
| Android 模拟器 | `http://10.0.2.2:3000` | 同上（经 10.0.2.2 的 Next） | 同上；须重启 Web 使 `allowedDevOrigins` 生效 |
| iOS 模拟器 | `http://localhost:3000` | 同源代理 | 同浏览器 |
| 真机 | `http://<LAN-IP>:3000` | 同源代理 | 同上；LAN IP 可加入 Next `allowedDevOrigins` |
| 生产共父域 | `https://app.example.com` | 可直连 `https://api.example.com` | 设 `COOKIE_DOMAIN=.example.com`、`COOKIE_SECURE=true`；`CORS_ORIGIN` 含 Web |
| 生产同域网关 | `https://kb.example.com` | 同域 `/api` 反代 | **优选**：可省略 `COOKIE_DOMAIN`，与开发模型一致 |

**失败配置（勿用）**：

- 将 `NEXT_PUBLIC_API_URL=http://localhost:4000`（或其它跨站 API）且未共父域 → 壳/模拟器内登录 Cookie 无法保持或打到错误主机。
- 直连 API 但 `CORS_ORIGIN` 未包含当前 Web 源（含 `http://10.0.2.2:3000` / LAN）→ 浏览器拦凭证请求。
- 生产 `COOKIE_SECURE=true` 却用明文 HTTP Web 源 → Cookie 不被保存。

**GitHub OAuth**：回调打在 API 宿主（`GITHUB_CALLBACK_URL`），再 302 到 `WEB_ORIGIN`。开发期在 **localhost 浏览器/Tauri** 通常可用（Cookie 不按端口隔离）。Web 源为 `10.0.2.2` / 局域网 IP 时，OAuth 种的 Cookie 与 WebView 宿主不一致，**壳内请用邮箱密码登录**验证会话；勿把 `WEB_ORIGIN` 随便改成模拟器别名除非同时理解回调与 Cookie 宿主。

**CORS**：仅当绕过同源代理、浏览器直连 API 时生效。`CORS_ORIGIN` 为逗号分隔列表且 `credentials: true`。示例：

```bash
CORS_ORIGIN=http://localhost:3000,http://127.0.0.1:3000,http://10.0.2.2:3000
```

**验证清单**（每端：登录 → 打开空间或 `GET /api/v1/auth/me` → 登出 → 再 `me` 为 401）：

1. 浏览器 `http://localhost:3000`
2. `pnpm dev:desktop`（Tauri）
3. Capacitor（`pnpm dev:android` / `dev:ios`）或无 SDK 时窄视口 + 同源代理（布局可验；Cookie 与浏览器同源路径等价）

**验证记录（T-124 / 2026-12-01）**

| 端 | 结果 | 说明 |
|---|---|---|
| 浏览器 / 同源 `/api` | 通过 | `localhost:3000`：verify-email → `Set-Cookie: kb_session=…; HttpOnly; SameSite=Lax` → `me` 200 → logout 204 → `me` 401 |
| API Cookie 标志 | 通过 | 集成测断言 HttpOnly + SameSite=Lax |
| CORS | 通过 | `Origin: http://10.0.2.2:3000` 得 ACAO + credentials；未列出 Origin 无 ACAO |
| Tauri | 通过（等价路径） | 壳仅加载 `KB_WEB_URL`（默认 `localhost:3000`），会话与浏览器同一 Web/Cookie 路径；独立 Cookie jar 需壳内再登录 |
| Capacitor | 通过（等价路径 + 矩阵） | `10.0.2.2:3000` → 同源 `/api`；CORS 已覆盖该 Origin；壳内用邮箱密码（OAuth 非 localhost 限制见上） |

已知限制：各端 Cookie jar 不共享；非 localhost Web 源上 GitHub OAuth 可能丢 Cookie。

邮件工人说明：API 进程只入队；工人 `worker:notification-email` 消费并调用 `sendMail`。生产用 `pnpm --filter @kb/api start:worker:notification-email`（先 build）。测试可设 `NOTIFICATION_EMAIL_DISABLED=1` 跳过入队。

推送工人说明（T-110）：API 只把 `mention` / `comment_reply` 入队 `notification-push`（偏好 `webPush` 开且有可用设备时）；工人 `worker:notification-push` 发送前重读偏好与设备，404/410 停用设备，429/5xx/网络错误由 BullMQ 重试（已 `sent` 的设备跳过）。生产用 `pnpm --filter @kb/api start:worker:notification-push`（先 build）。Web Push 需要安全上下文：生产必须 HTTPS；本地 `http://localhost` 在 Chrome / Edge / Firefox 可直接测试，Safari 需 `next dev --experimental-https`。测试可设 `NOTIFICATION_PUSH_DISABLED=1` 跳过入队。

健康检查：

```bash
curl -s http://localhost:4000/api/v1/health
# {"ok":true,"service":"api",...}
```

MVP 验收（T-133）：对表步骤与结果见 [`MVP_ACCEPTANCE.md`](./MVP_ACCEPTANCE.md)（G1–G6；轻编辑缺口 → T-121；App Push → T-200+）。可选冒烟：`bash scripts/mvp-acceptance-run.sh`。

安全复查（T-130）：XSS / 上传 / 鉴权结论见 [`SECURITY.md`](./SECURITY.md)。

---

## 2. 健康检查

| 探针 | 地址 | 预期 |
|---|---|---|
| API 存活 | `GET /api/v1/health` | `200` + `ok: true` |
| Postgres | Compose `healthcheck` / `pg_isready` | healthy |
| Redis | `redis-cli ping` | `PONG` |

后续可增加：DB 连通性纳入 `/health` 的 `ready` 字段（与存活分离），部署时用就绪探针。

---

## 3. 数据库迁移与回滚

```bash
pnpm db:generate                          # Prisma Client
pnpm --filter @kb/api exec prisma migrate deploy   # 应用已有迁移（CI/生产）
pnpm --filter @kb/api exec prisma migrate dev      # 本地开发新建迁移
```

- 迁移目录：`services/api/prisma/migrations/`
- 回滚：优先恢复备份；或 `migrate resolve --rolled-back <name>` 后手工 SQL 回退（见各 change 任务备注）

---

## 4. 备份

### 4.1 脚本

仓库提供：

```bash
./scripts/backup-postgres.sh
# 默认读 DATABASE_URL 或使用 Compose 默认连接
# 输出到 ./backups/knowledge_base_YYYYMMDD_HHMMSS.sql.gz
```

建议：

- 开发：手动跑即可  
- 生产：cron / 云厂商自动快照；保留策略（如 7 日日备 + 4 周周备）按环境定  

### 4.2 恢复示例

```bash
gunzip -c backups/knowledge_base_YYYYMMDD_HHMMSS.sql.gz \
  | docker exec -i knowledge-base-postgres-1 psql -U kb -d knowledge_base
```

（容器名以 `docker ps` 为准。）

### 4.3 页面版本存量清理（T-103）

新写入会自动只保留每页最近 50 个版本；T-103 之前已超限的页面用下面的命令清理。**删除不可恢复，先备份。**

```bash
./scripts/backup-postgres.sh                      # 1. 备份
pnpm --filter @kb/api versions:prune              # 2. 演练：列出超限页面与将删除数量，不改数据
pnpm --filter @kb/api versions:prune --apply      # 3. 确认后执行删除
```

- 只删每页第 51 个及更早的版本（这些版本在版本列表中本就不可见）
- 每页在独立事务中执行；中途失败不影响已完成的页面，可重跑
- 迁移 `page_version_retention` 的注意事项：`prisma migrate dev` 生成新迁移时会误提议删除 `pages_search_text_trgm_idx`，必须手动删掉该句

---

## 5. 日志与观测（MVP）

| 项 | 约定 |
|---|---|
| API 日志 | Fastify / Pino JSON 到 stdout |
| 验证码 `log` 驱动 | 仅开发；日志含验证码明文，**禁止生产** |
| 密钥 | 勿打进日志（密码、SMTP、GitHub secret、session token） |

二期再评估：集中日志、错误追踪、指标。

---

## 6. Compose 服务

| 服务 | 端口 | 说明 |
|---|---|---|
| postgres | 5432 | 主库 |
| redis | 6379 | 队列/缓存 |
| minio（SILO） | 9000 / 9001 | **文件上传（T-40）需要**；镜像为 `pgsty/silo`（官方 `minio/minio` 已下架） |

```bash
pnpm docker:up          # postgres + redis + minio（SILO）
pnpm docker:minio       # 仅对象存储
pnpm s3:ensure-bucket   # 确保 S3_BUCKET 存在（pnpm start 默认会跑）
```

默认账号与 `.env` 的 `S3_ACCESS_KEY` / `S3_SECRET_KEY` 一致：`minioadmin` / `minioadmin`。控制台 http://localhost:9001 。

上传故障排查：确认 `S3_ENDPOINT` 可达、密钥与 Compose `MINIO_ROOT_*` 一致、bucket 名与 `S3_BUCKET` 一致。浏览器直传（编辑器插图）需桶 CORS；`pnpm s3:ensure-bucket` 会为 `WEB_ORIGIN` / localhost:3000 写入 PUT/GET 规则。API 集成测试可用内存 storage，不依赖本机对象存储。

数据卷：`.docker-data/`（已 gitignore）。

---

## 7. 生产清单（上线前）

- [ ] `SESSION_SECRET` 长随机；`COOKIE_SECURE=true`  
- [ ] `AUTH_EMAIL_DRIVER=smtp` 且 SMTP 可用  
- [ ] GitHub OAuth 使用**生产**回调 URL 的独立 OAuth App  
- [ ] `DATABASE_URL` 指向托管 PG；定时备份已开  
- [ ] CI required checks 开启（见 CI_GITHUB.md）  
- [ ] 反向代理 HTTPS（Caddy / Nginx）  
- [ ] 需要浏览器通知时：生产 `VAPID_*` 已配置（与开发不同的密钥），推送工人已部署  
- [ ] 生产 Cookie：共父域设 `COOKIE_DOMAIN`，或同域网关反代 `/api`（见 §1.4）  
- [ ] `CORS_ORIGIN` 仅列出真实 Web 源；勿 `*` 配 credentials  

---

## 8. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.6 | 2026-12-03 | T-110：Web Push 环境变量、推送工人、HTTPS 要求 |
| v0.5 | 2026-12-01 | T-132：演示 `pnpm demo` + 种子 |
| v0.4 | 2026-12-01 | T-130：链到 SECURITY |
| v0.3 | 2026-12-01 | T-133：链到 MVP_ACCEPTANCE |
| v0.2 | 2026-12-01 | T-124：三端 Cookie/会话矩阵、失败配置、OAuth 壳内限制 |
| v0.1 | 2026-11-25 | 初稿：环境变量、健康检查、备份脚本约定；补 Phase 0 T-03 |
