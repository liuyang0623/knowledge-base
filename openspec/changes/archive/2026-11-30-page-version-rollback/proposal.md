# Proposal

## Why

版本列表与只读预览（T-101）已可用，但误改正文后无法把页面恢复到历史快照；PRD F-VER-04（回滚须产生新版本、禁止静默覆盖历史）未闭合。

## What Changes

- API：`POST /pages/:id/versions/:versionId/restore`：将历史 `title`/`contentJson` 写回页面；同事务保留当前 tip 快照 + 写入回滚后的新版本；同步出链与 `searchText`
- 鉴权：`editor|admin`；viewer / 非成员失败；错页或缺失 version 404
- Web：预览 Dialog / 版本条目提供「回滚」；`ConfirmDialog` 确认；成功 toast + 刷新当前页与版本列表
- shared / api-client；TECH / WEB_UI / UI_LAYOUT / TASKS 回写

## Non-goals

- 版本 diff / 并排对比
- 保留策略截断（**T-103**）
- 改列表/预览契约（T-101）
- CRDT/共编冲突解决

## PRD 覆盖

- **F-VER-04** 回滚：以历史内容创建**新版本**；禁止静默覆盖历史

## Capabilities

### New Capabilities

- （无；在既有 `page-versions` 上增量）

### Modified Capabilities

- `page-versions`: 增加回滚 API 与 UI 行为

## Impact

- **services/api**：restore 路由 + integration
- **apps/web**：`VersionsPanel` 确认回滚；工作区刷新正文
- **packages/shared**、**api-client**
- 桌面/移动共用面板；无独立壳改动
