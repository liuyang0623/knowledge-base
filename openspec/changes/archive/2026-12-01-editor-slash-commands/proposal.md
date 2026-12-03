# Proposal

## Why

T-30 已挂基础块 schema，但缺少可见插入入口；placeholder 写「输入 / 打开命令」却未实现 Slash。T-33（F-EDT-02）补齐 `/` 菜单，让标题、列表、待办、代码块等可被发现与插入。

## What Changes

- 可编辑正文中输入 `/`（行首或块内约定位置）弹出 Slash 菜单，可筛选并插入常用块
- 至少覆盖：标题 1–3、有序/无序列表、待办、代码块、引用、分割线；可选入口：图片、页面链接（复用既有流程）
- `viewer` / 只读模式 MUST NOT 出现 Slash 菜单
- 插入后变更进入既有自动保存；对齐 placeholder 文案与行为
- 更新 `page-editor` 规格；必要时 UI_LAYOUT / WEB_UI 一句说明

## Non-goals

- 格式工具栏视觉体系（→ **T-34**）
- Markdown 快捷输入专项收口（→ **T-32**）
- 表格块（→ **T-35**；本变更 Slash 可不列表格或仅占位禁用）
- 新 API / 改 `contentJson` 存储形态（除既有节点类型）

## PRD

- **F-EDT-02** Slash 命令插入块
- 支撑 **F-EDT-01** 基础块可发现性

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`：新增 Slash `/` 插入常用块的行为要求

## Impact

- **packages/editor**：Slash suggestion（可复用 `@tiptap/suggestion` + tippy，对齐 `[[` / `@`）
- **apps/web**：样式/壳层若需挂载菜单 DOM；桌面与移动轻编辑均可触发（只读除外）
- **API / DB**：无变更
