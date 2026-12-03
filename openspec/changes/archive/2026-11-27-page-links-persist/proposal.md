# Proposal

## Why

T-50 已能在正文插入 `pageLink` 节点，但保存时不写入 `page_links`，无法支撑反向链接（T-52）与断链治理（T-53）。本变更在 PATCH 持久化 `contentJson` 时服务端解析出链并同步表数据（F-LNK-01）。

## What Changes

- 服务端在更新页面 `contentJson` 时，从 TipTap JSON 提取 `pageLink` 的 `pageId` 集合
- 将出链同步到已有 `page_links` 表（按 `from_page_id` 替换为当前集合；去重；忽略非法/跨空间/自身目标）
- 仅 title/树字段等不含正文的 PATCH 不改动出链
- 文档回写 T-51 / F-LNK-01；为 T-52 提供数据前提（本变更不暴露反向链接 API）

## Non-goals

- 反向链接面板 / 列表 API（**T-52**）
- 断链提示 UI（**T-53**）
- 前端再算一遍出链；跨空间链接；自动建页并链入
- 改 `pageLink` 编辑器 UX（已由 T-50 覆盖）

## PRD 覆盖

- **F-LNK-01** 解析并持久化页面出链

## Capabilities

### New Capabilities

- `page-links`: 页面出链解析与 `page_links` 持久化（后续 T-52/T-53 可继续扩展本能力）

### Modified Capabilities

- （无）

## Impact

- **services/api**：`PATCH /pages/:id` 与出链同步逻辑；集成测试
- **Prisma**：复用已有 `PageLink` / `page_links`（无新迁移预期）
- Web/桌面/移动：无 UI 变更（随自动保存间接生效）
