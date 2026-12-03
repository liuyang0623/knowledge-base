# Proposal

## Why

评论/反向链接/版本/搜索已分别接到 `MobileShell`，但 T-120（F-MOB-01）尚未正式收口：移动端列表↔详情与 URL/`activePageId` 不同步（深链 `?page=` 可能先停在列表），也缺少独立能力规格与验收口径。

## What Changes

- 收口移动 Web 壳：列表（树 + 搜索）→ 详情（真正文）→ 底栏 Sheet（评论/链接/版本）全链路 live，无演示假数据
- 导航：`activePageId` / `?page=` 与 list|detail 视图一致（含异步加载与返回列表）
- 文档：UI_LAYOUT / WEB_UI（若需）/ TASKS T-120；openspec 主规格增量

## Non-goals

- Capacitor / 原生壳（**T-123**）
- 移动端「轻编辑」专项增强（**T-121**；现有 `canEdit` 编辑可保留不扩）
- Tauri 桌面壳（**T-122**）
- 新后端 API

## PRD 覆盖

- **F-MOB-01** 移动端浏览、搜索、评论（链接/版本面板同壳能力）

## Capabilities

### New Capabilities

- `mobile-shell`: 移动断点工作区壳的浏览与工具面板行为

### Modified Capabilities

- （无强制修改；可引用既有 search-ui / page-comments / page-links / page-versions 行为）

## Impact

- **apps/web**：`MobileShell`（及必要时 workspace 协作字段）
- **docs**：UI_LAYOUT、TASKS；可能 WEB_UI
- 桌面 `AppShell` 不变；无 API / DB 变更
