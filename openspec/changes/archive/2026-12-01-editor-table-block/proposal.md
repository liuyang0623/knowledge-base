# Proposal

## Why

一期块类型已含表格（F-EDT-09），但编辑器尚无 table 节点与插入/改行列能力。T-35 补齐基础表格，写入 `contentJson` 并走自动保存，与 Slash/工具栏入口衔接。

## What Changes

- `@kb/editor` 接入 TipTap Table（table / row / cell / header）：默认可编辑单元格
- 插入：Slash「表格」；桌面格式工具栏增加表格按钮（默认 3×3 或可配置小表）
- 可编辑态支持增删行/列（气泡菜单、块内控件或快捷命令；至少一种清晰入口）
- 只读/`viewer` 可渲染表格，无编辑/增删入口
- 样式：`.kb-prose` 下表格可读（边框、单元格 padding；深浅色）
- 更新 `page-editor` 规格与 UI_LAYOUT / TECH / PRD（F-EDT-09）

## Non-goals

- 合并单元格、嵌套表、Excel 导入导出、列宽拖拽持久化
- Markdown `|` 表快捷（可后续）；完整 Notion 表属性系统

## PRD

- **F-EDT-09** 表格块
- 支撑 **F-EDT-01** / **F-EDT-02** / **F-EDT-08** 入口

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`：表格节点、插入与行列编辑、只读渲染

## Impact

- **packages/editor**：table 扩展 + Slash 命令；可选 insert helper
- **apps/web**：工具栏按钮；globals 表格样式；可选行列控件 UI
- **API/DB**：无 schema 变更（JSON 节点）
