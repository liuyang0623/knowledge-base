# Tasks

## 1. 种子脚本

- [x] 1.1 实现幂等 seed（演示用户 A/B、空间 slug、≥3 级 ≥5 页、样例互链/正文关键词）；复用 argon2；Prisma seed 配置或 `scripts/seed-demo.ts`
- [x] 1.2 根/`@kb/api` 增加 `db:seed`（及必要时 package.json `prisma.seed`）

## 2. 一键演示入口

- [x] 2.1 增加 `pnpm demo`（或 `SEED=1` 路径）：Compose 依赖 + migrate + seed + 启 Web/API；确保默认 `pnpm start` 不自动 seed
- [x] 2.2 OPS（及 README 短链）写演示步骤、凭证、种子树、重置/跳过；可链 MVP_ACCEPTANCE

## 3. 验证

- [x] 3.1 空库或可写库执行 seed 两次（幂等）+ 用演示账号登录看到空间页；勾 TASKS T-132

## Workflow follow-up

- 归档 `demo-compose-seed` 并 sync 主规格
- 下一：P1 `T-131` 或 `T-121` 轻编辑
