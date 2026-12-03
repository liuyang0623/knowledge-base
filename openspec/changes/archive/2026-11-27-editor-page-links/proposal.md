# Proposal

## Why

工作区已有正文编辑与自动保存，但无法在文档内结构化引用同空间其它页面，无法支撑 G3 / F-EDT-05 的知识互链起点。本变更只做「插入与展示页面链接」；出链入库与反向链接留给 T-51/T-52。

## What Changes

- `@kb/editor` 增加页面链接节点/标记（如 `pageLink`）：稳定携带目标 `pageId` 与展示标题
- 可编辑时支持 `[[`（或等价）触发同空间页面选择并插入；可选工具栏/菜单入口
- 点击链接在工作区内切换到目标页（复用现有选页/URL sync）；viewer 可点不可插
- 普通外链继续走现有 Link 扩展，与页面链接区分
- 文档回写 T-50 / F-EDT-05

## Non-goals

- 保存时解析并写入 `page_links` 表（**T-51**）
- 反向链接面板（**T-52**）、断链提示 UI（**T-53**）
- Slash 命令插链（**T-33**）、Markdown 快捷（**T-32**）可后接
- 跨空间链接、新建页面并链入、@用户 mention（**T-91**）

## PRD 覆盖

- **F-EDT-05** 插入页面链接 / Mention 文档（本文档链接部分；用户 @ 不在本变更）

## Capabilities

### New Capabilities

- （无）

### Modified Capabilities

- `page-editor`: 增加同空间页面链接的插入、渲染与工作区内跳转；与自动保存/只读共存

## Impact

- **packages/editor**、**apps/web**（PageBodyEditor / 选择器 / 点击跳转）
- 无新 API（页面列表复用现有 `listPages`）；桌面/移动随 Web
