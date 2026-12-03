# GitHub Actions + 代码审核 Agent 接入草案

| 项 | 内容 |
|---|---|
| 仓库假设 | **Public**（公开仓） |
| 状态 | 草案 v0.1 |
| 日期 | 2026-11-25 |
| 关联 | [TECH_SELECTION](./TECH_SELECTION.md) §7.2、[TASKS](./TASKS.md) T-02 |

---

## 1. 目标分工

| 层 | 工具 | 职责 | 是否合并门禁 |
|---|---|---|---|
| **硬门禁** | GitHub Actions（本仓库 workflow） | `lint` / `typecheck` / `test` / `build` | **是**（required checks） |
| **软门禁** | CodeRabbit（推荐） | PR 摘要、风险点、建议改法 | **否**（评论辅助；可人工要求 resolve） |
| **可选加深** | CodeQL / Dependabot | 安全扫描、依赖升级 PR | 安全告警可升 required |

原则：**CI 失败不能合；AI 审核不当唯一否决权**，避免模型误报卡死进度。

---

## 2. 推荐审核 Agent：CodeRabbit（公开仓免费）

公开仓库安装后，按官方说明可对 **public repo 长期免费**做 PR review（有 fair use / 速率限制）。  
私有仓完整审核需付费；本项目按 public 选型。

### 2.1 安装步骤（需仓库 Admin）

1. 打开 [CodeRabbit GitHub App](https://github.com/apps/coderabbitai) → **Install**。  
2. 选择本组织/账号 → 勾选本仓库（或 All repositories）。  
3. 授权后，下一次打开或更新 **Pull Request** 即会自动评论。  
4. （可选）在 PR 评论 `@coderabbitai review` 手动触发；`@coderabbitai summary` 刷新摘要。

无需把 API Key 写进 Actions Secrets；App 走 GitHub 安装权限。

### 2.2 仓库配置文件

根目录已提供 [`.coderabbit.yaml`](../.coderabbit.yaml)：

- 忽略 `pnpm-lock.yaml`、设计稿缓存、文档纯文案时可降噪  
- 中文/英文评论按团队习惯可改 `language`  
- `path_filters` 排除生成物与超大无关 diff  

改完配置后，新 PR 或空 commit 推送后生效。

### 2.3 分支保护建议（Settings → Branches）

对 `main`（或 `master`）：

1. Require a pull request before merging  
2. Require status checks to pass：勾选 **`CI`**（workflow 名，见下）  
3. （可选）Require conversation resolution — 逼人处理 CodeRabbit 关键评论  
4. **不要**把 CodeRabbit 设成唯一 required check（它不是 GitHub Check 门禁）

---

## 3. GitHub Actions 流水线

### 3.1 文件

| 文件 | 作用 |
|---|---|
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | PR / push 到 `main`：install → generate → lint → typecheck → migrate → test → build；job 内起 Postgres 16 与 Redis 7 服务 |
| [`.github/workflows/codeql.yml`](../.github/workflows/codeql.yml) | （可选）周更 + PR 安全扫描，公开仓免费额度通常够用 |

同一次推送会出现 **CI** 与 **CodeQL** 两条运行记录：它们是两个独立 workflow，都在 push 到 `main` 时触发，不是重复执行。

### 3.2 本地等价命令

```bash
pnpm install --frozen-lockfile
pnpm db:generate          # 需要 DATABASE_URL（可用 .env.example 值）
pnpm lint
pnpm typecheck            # apps/web 会先运行 next typegen
pnpm --filter @kb/api exec prisma migrate deploy
pnpm test                 # 有 DATABASE_URL 时运行 API 集成测试
pnpm build
```

- **数据库**：CI 的 `services.postgres`（`postgres:16-alpine`，用户 / 密码 / 库名均与 `docker-compose.yml` 一致）每次都是空库，测试前执行 `migrate deploy`。集成测试只要设置了 `DATABASE_URL` 就会运行（`describe.runIf(hasDb)`），所以数据库必须存在。
- **Redis**：`services.redis`（`redis:7-alpine`）。没有 `REDIS_URL` 时邮件入队测试会被跳过，其余测试不受影响。
- **路由类型**：`LayoutProps` / `PageProps` 等全局类型由 Next 生成在 `apps/web/.next/types/`（已被 git 忽略）。本地开着 `next dev` 时总是存在，干净的 CI 环境中需要先 `next typegen`，否则 typecheck 报 `Cannot find name 'LayoutProps'`。

### 3.3 分钟与缓存

- 使用 `actions/setup-node` + `pnpm/action-setup`，并缓存 pnpm store  
- `concurrency`：同一分支新推送取消旧 run，省分钟  
- Public 仓免费 Actions 分钟通常够 MVP；若超限再拆 `paths` 过滤

### 3.4 后续可加（未写入本草案执行范围）

| 项 | 何时加 |
|---|---|
| Playwright / 关键测 | M1 账号流稳定后 |
| Compose + migrate 集成测 job | M1 有 CRUD 后 |
| Deploy preview | 有托管环境后再接 |
| Greptile | 仅当 CodeRabbit 不够用时作第二意见（注意额度） |

---

## 4. 与 OpenSpec / 开发流的配合

1. 本地或 Cursor 完成 change → 开 PR  
2. **Actions CI** 跑绿  
3. **CodeRabbit** 留审 → 作者按需改或回复  
4. 人工 Approve → 合并  

OpenSpec 的 Propose/Apply 不替代 CI；规格变更若改 API 契约，应落在同 PR 的 `docs/` + 代码里，方便 Rabbit 与 reviewer 对照。

---

## 5. 推送前注意：嵌套 Git

当前 `apps/web` 若仍带独立 `.git`（早期单独 `create-next-app` 残留），会导致：

- Next/Turbopack 把 `apps/web` 当成仓库根，忽略上层 `pnpm-workspace.yaml`
- 根目录 `git push` 时 web 可能变成 submodule / 不被跟踪

**处理**：在仓库根初始化/使用唯一 `.git`，并删除嵌套目录：

```bash
# 仅当确认 apps/web/.git 是误建、且无需要保留的独立历史时
rm -rf apps/web/.git
```

`apps/web/next.config.ts` 已设置 `turbopack.root` / `outputFileTracingRoot` 指向 monorepo 根，避免仅依赖 Git 探测。

---

## 6. 验收清单（接入完成标准）

- [ ] 仓库已设为 Public  
- [ ] 根目录为唯一 Git 仓库（无 `apps/web/.git`）  
- [ ] `ci.yml` 已推到默认分支，示例 PR 上出现 **CI** check  
- [ ] CodeRabbit App 已安装，示例 PR 出现机器人评论  
- [ ] `main` 分支保护已勾选 required：**CI**  
- [ ] `.coderabbit.yaml` 路径过滤无误伤业务代码  

---

## 7. 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.1 | 2026-11-25 | 初稿：Public + CodeRabbit + Actions 基线；附 workflow |
