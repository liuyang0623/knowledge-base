# Design

## Context

- Compose 已有 postgres/redis/minio；`pnpm start`（`scripts/dev.sh`）起依赖 + migrate + Web/API，**无种子**。
- TECH_SELECTION 曾写 api+web 入 Compose；当前实践是宿主机 pnpm + 容器化依赖。T-132 优先「能演示」，不强迫镜像化应用。
- UI_LAYOUT：产品 UI 无假数据；种子为 **opt-in 开发库数据**，不进前端硬编码。

## Goals / Non-Goals

**Goals:** 幂等 seed；`pnpm demo`（或等价）；OPS 演示节。

**Non-Goals:** Web/API Dockerfile 生产发布；K8s；CI 每次灌种子。

## Decisions

### 1. 运行模型

- **选定**：演示 = Compose 依赖（现有）+ 宿主机 `pnpm` 跑 Web/API + Prisma seed。
- **备选**：全栈 Docker — 成本高、与现 Next turbopack 开发模型冲突。落选为本变更。

### 2. 种子内容（最小可演示）

| 实体 | 约定 |
|---|---|
| 用户 A | 已验证；邮箱/密码写在 OPS（如 `demo@example.com` / 固定开发密码） |
| 用户 B | 可选第二成员（便于演示评论 @）；可同批创建 |
| 空间 | 固定 slug（如 `demo`）；admin=A |
| 页面 | ≥3 级链 + 共 ≥5 页；含可搜关键词与一篇带 pageLink 的样例（便于演示 G1–G3） |

幂等：按 email/slug/稳定标题查找，存在则跳过或更新正文。

### 3. 命令

- `pnpm db:seed` → Prisma `db seed` 或 `tsx` 脚本。
- `pnpm demo` → `SEED=1` 的 `dev.sh` 变体，或 `dev.sh` 后调 seed 再 `pnpm dev`；**默认 `pnpm start` 不 seed**。
- 环境变量：`SKIP_SEED=1` / 仅 `pnpm demo` 触发。

### 4. 密码哈希

- 复用 API 现有 argon2 工具，避免明文入库。

## Risks / Trade-offs

- [演示密码进文档] → 仅本地；OPS 标明禁止生产
- [污染开发库] → 幂等 + 文档清理；可用独立 DB
- [种子过大] → 控制在演示最小集

## Migration Plan

- 无 schema 迁移（除非 seed 依赖新表——不需要）。
- 回滚：删演示用户/空间或重建卷。

## Open Questions

- 无（全栈镜像明确非本变更）。
