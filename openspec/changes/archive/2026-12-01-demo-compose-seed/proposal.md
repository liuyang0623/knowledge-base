# Proposal

## Why

本地已有 Compose 基础设施与 `pnpm start`，但缺少**可重复的演示种子数据**与「给路人看」的一键演示入口；M5 / NF-06 要求演示环境可运维，否则每次演示都要手工建空间与页面。

## What Changes

- 提供 **幂等种子脚本**（演示账号、空间、≥3 级树与多篇页面、可选第二成员），文档写明默认邮箱/密码（仅开发）
- 提供 **一键演示命令**（如 `pnpm demo`）：起 Compose 依赖 → migrate → seed → 启动 Web/API（或明确等价组合）
- 更新 OPS：演示步骤、种子内容清单、重置/跳过说明
- 不强制把 Web/API 打进生产级镜像（可作为非目标；若加 compose profile 仅可选）

## Non-goals

- 生产多环境编排（K8s/Helm）
- 完整容器化 Web+API 镜像发布流水线
- 替换 UI_LAYOUT「无演示假数据」的产品默认：种子仅 opt-in，日常 `pnpm start` 默认不灌种子
- Push / 安全渗透 / T-131 性能

## Capabilities

### New Capabilities

- `demo-compose-seed`：演示用一键启动约定与可重复种子数据（M5、NF-06）

### Modified Capabilities

- （无强制修改既有业务能力契约；种子不改变 API 语义）

## Impact

- **脚本**：`scripts/` / Prisma seed / package.json scripts
- **OPS / README**：演示路径
- **DB**：仅开发库写入演示行；可文档化清理方式
- **无 BREAKING** API
