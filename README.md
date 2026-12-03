# Knowledge Base

块编辑驱动的团队知识库（Web / PC / 移动）。

## 文档

- [产品需求文档 PRD](./docs/PRD.md)（当前 v0.2）
- [技术选型文档](./docs/TECH_SELECTION.md)（当前 v0.1）
- [技术详细设计](./docs/TECH_DESIGN.md)（目录 / 表 / API / 序列）
- [第 2 期技术设计](./docs/TECH_DESIGN_PHASE2.md)（App Push、实时协同、选区评论、分享、标签、模板、附件、页面权限、搜索升级）
- [环境与运维](./docs/OPS.md)
- [UI 布局说明](./docs/UI_LAYOUT.md)
- [Web UI 工程规范](./docs/WEB_UI.md) — 确认弹窗、组件约定等
- [Agent 指南 AGENTS.md](./AGENTS.md) — 给 Cursor / 编码 Agent 的硬约束入口
- [任务清单（按依赖）](./docs/TASKS.md) — OpenSpec 分模块推进用
- [GitHub Actions + CodeRabbit 接入](./docs/CI_GITHUB.md)
- [OpenSpec 工作区](./openspec/README.md)

## 仓库结构

```text
knowledge-base/
├── apps/
│   ├── web/          # Next.js（主 UI）
│   ├── desktop/      # Tauri 壳（待脚手架）
│   └── mobile/       # Capacitor 壳（待脚手架）
├── packages/
│   ├── shared/       # Zod schema / 类型 / 常量
│   ├── ui/           # 共享 UI 原语
│   ├── editor/       # Tiptap 封装
│   └── api-client/   # HTTP 客户端
├── services/
│   └── api/          # Fastify + Prisma
├── docs/
├── openspec/
├── docker-compose.yml
└── pnpm-workspace.yaml
```

## 本地启动

前提：Node.js ≥ 22、pnpm 9；Docker 建议开启（Postgres / Redis / MinIO）。

**一键（推荐）**：起依赖 → 建桶 → migrate → Web + API

```bash
pnpm install   # 首次
pnpm start     # = bash scripts/dev.sh（不灌种子）
pnpm demo      # 同上 + 演示种子（T-132）；登录见 docs/OPS.md §1.5
```

- Web：http://localhost:3000  
- API：http://localhost:4000  
- MinIO 控制台：http://localhost:9001（`minioadmin` / `minioadmin`）

可选环境变量：`SKIP_DOCKER=1`、`SKIP_MIGRATE=1`、`SKIP_MINIO=1`、`SKIP_S3_BUCKET=1`；演示可 `SKIP_SEED=1`。

仅前后端（依赖已在跑时）：

```bash
pnpm dev
```

单独进程：

```bash
pnpm docker:up   # postgres + redis + minio
pnpm s3:ensure-bucket
pnpm db:deploy
pnpm dev:web
pnpm dev:api
```

环境变量见 `.env.example` / `docs/OPS.md`。

## 状态

- Phase 0 基建完成（含 TECH_DESIGN、OPS、CI）
- `auth-session` 已归档；主规格见 `openspec/specs/user-auth/`
- 下一步：OpenSpec Propose 空间 CRUD（`spaces-crud`），或补个人资料 / 会话门禁
