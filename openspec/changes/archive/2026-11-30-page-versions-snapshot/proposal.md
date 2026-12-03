# Proposal

## Why

页面可编辑保存，但误改后无法依赖历史副本恢复；表 `page_versions` 已在骨架中，需在保存/发布时写入整页快照，落地 F-VER-01，为列表/预览/回滚（T-101/102）铺路。

## What Changes

- 在会改动正文或「有意义保存」的路径上写入 `page_versions`（至少：`contentJson` 变更；发布 `draft→published` 可一并快照——实现选定并写 TECH）
- 快照字段：`title`、`contentJson`、`createdById`、`createdAt`；整页 JSON，不做 diff
- MVP 可不暴露列表 API（→ T-101）；本变更以落库 + integration 可观测为主
- 文档回写 TECH / TASKS T-100

## Non-goals

- 版本列表 / 只读预览 UI 与 API（**T-101**）
- 回滚（**T-102**）
- 保留策略截断（**T-103**）
- 共编 CRDT / 冲突合并

## PRD 覆盖

- **F-VER-01** 保存/发布时生成版本快照

## Capabilities

### New Capabilities

- `page-versions`: 页面版本快照落库（本变更仅写入；读写 API 可后续增量）

### Modified Capabilities

- `pages`: 更新正文/发布时触发快照写入（行为增量）

## Impact

- **services/api**：PATCH（及必要时 publish）路径插入版本行；integration
- **Web**：无新 UI（前端无感，除后续版本面板）
