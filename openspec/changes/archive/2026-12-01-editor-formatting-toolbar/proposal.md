# Proposal

## Why

Slash（T-33）解决了「能插入」，但仍缺常驻格式工具栏：粗斜体、标题、列表、待办、代码等需一键切换，且现有链接/图片按钮零散、无统一视觉。T-34（F-EDT-08）补齐桌面主路径工具栏并收敛样式。

## What Changes

- 可编辑页提供格式工具栏：至少粗体、斜体、标题（或层级）、有序/无序列表、待办、代码块（或行内代码）、引用；激活态反映当前选区
- 将页面链接、图片入口收入同一工具栏（分组），替换散落 ghost 按钮的观感
- 工具栏视觉：分组、图标按钮、激活/禁用态；与现有 token 一致
- 移动 `lightEdit`：可精简工具栏或保留核心标记 +「更多」；不要求与桌面像素一致
- `viewer`/只读不展示写工具栏
- 更新 `page-editor` 规格与 UI_LAYOUT

## Non-goals

- Slash 菜单重做（已 T-33）
- Markdown 快捷输入专项（→ T-32）
- 表格 UI（→ T-35；工具栏可不放表格或灰显占位）
- 浮动 BubbleMenu 作为唯一入口（可选增强，非必须）

## PRD

- **F-EDT-08** 格式工具栏
- 支撑 **F-EDT-01** 可见操作

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`：新增格式工具栏行为与只读约束

## Impact

- **apps/web**：`PageBodyEditor`（及可选独立 `EditorToolbar` 组件）
- **packages/editor**：可选导出 toggle helpers；不强制改 schema
- **API / DB**：无
