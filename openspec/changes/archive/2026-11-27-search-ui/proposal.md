# Proposal

## Why

搜索 API（T-60）已可用，但桌面顶栏搜索框与移动列表顶搜索仍是占位/仅本地标题过滤，用户无法按正文关键词找到页面并跳转（G2 / F-SRH-01、F-MOB-01）。

## What Changes

- 桌面 `TopBar`：空间内关键词搜索（调用 `listSpaceSearch`），结果下拉/面板，点击 `selectPage` 打开页
- 移动 `MobileShell` 列表顶：有查询时走空间搜索 API（含正文命中），不仅本地标题过滤；点击进详情
- 防抖、加载/空态/失败用 toast（WEB_UI）；空查询不请求或清空结果
- 文档回写 T-61、TECH_DESIGN / WEB_UI / UI_LAYOUT 相关句

## Non-goals

- 结果高亮（**T-62**）
- 跨空间全局搜索、⌘K 命令面板（可后续）
- Meilisearch（**T-304**）
- Demo 壳（无 `WorkspaceProvider`）接真 API——可保持本地过滤或禁用

## PRD 覆盖

- **F-SRH-01** 关键词搜索 UI + 跳转（高亮除外）
- **F-MOB-01** 移动端搜索

## Capabilities

### New Capabilities

- `search-ui`: 工作区桌面/移动搜索交互与跳转

### Modified Capabilities

- （无）— API 契约已由 `search` 覆盖

## Impact

- **apps/web**：`top-bar`、`mobile-shell`、共享搜索组件/hook；`api.listSpaceSearch`
- 桌面/移动随 Web；无后端/迁移
