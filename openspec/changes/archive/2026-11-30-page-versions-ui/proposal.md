# Proposal

## Why

T-100 已在保存/发布时落库快照，但用户无法在右栏/移动 Sheet「版本」中查看历史与预览内容；F-VER-02/03 未闭合，回滚（T-102）也缺少入口数据。

## What Changes

- API：`GET /pages/:id/versions` 列表（时间、操作者、摘要）；`GET /pages/:id/versions/:versionId` 详情（含只读 `contentJson` + title）
- 鉴权：空间成员可读；非成员 404
- Web：RightRail / Mobile Sheet「版本」Tab 接真列表；点击一项只读预览（Dialog/Sheet 或内嵌只读编辑器）；失败 toast
- shared / api-client 契约；TECH / WEB_UI / UI 回写

## Non-goals

- 回滚写回（**T-102**）
- 版本 diff / 并排对比
- 保留策略截断（**T-103**）
- 改快照写入规则（T-100）

## PRD 覆盖

- **F-VER-02** 版本列表（时间、操作者、摘要）
- **F-VER-03** 只读预览历史版本

## Capabilities

### New Capabilities

- （无；在既有 `page-versions` 上增量）

### Modified Capabilities

- `page-versions`: 增加列表与只读预览 API/UI 行为

## Impact

- **services/api**：versions 路由 + integration
- **apps/web**：VersionsPanel（桌面右栏 + 移动 Sheet）；只读预览
- **packages/shared**、**api-client**
