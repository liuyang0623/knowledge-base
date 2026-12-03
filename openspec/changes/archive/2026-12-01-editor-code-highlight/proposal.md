# Proposal

## Why

代码块目前仅为纯文本，不利于阅读与粘贴示例。团队 wiki 常见多语言片段，需要在编辑/只读态做语法高亮，并支持选择主流语言。

## What Changes

- 将 TipTap 代码块升级为带 `language` 的高亮代码块（CodeBlockLowlight + lowlight/highlight.js）
- 白名单注册主流语言；未知/空语言回退为 plaintext
- 可编辑时提供语言选择（代码块角标或工具栏上下文）；变更写入 `contentJson` 并走自动保存
- 只读/`viewer` 仍渲染高亮，无语言编辑控件
- 深浅色各一套高亮主题样式
- 文档：PRD 增补 **F-EDT-10**，`docs/TASKS.md` 增补 **T-36**，更新 UI_LAYOUT / TECH 简述

## Non-goals

- 完整 IDE（补全、诊断、LSP）
- 全量 highlight.js 语言包（仅白名单）
- Shiki / 服务端渲染高亮
- Markdown 围栏语言解析专项（可由后续 T-32 衔接写入 `language`）
- 改 API/DB schema

## PRD

- 新增 **F-EDT-10** 代码块语法高亮（任务 **T-36**）
- 增强 **F-EDT-01** 代码块可读性

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`：代码块高亮、语言属性与选择、只读仍着色

## Impact

- **packages/editor**：扩展替换 StarterKit codeBlock；依赖 `lowlight` / `@tiptap/extension-code-block-lowlight`（或等价）
- **apps/web**：语言选择 UI、globals 高亮主题；桌面/移动同一套 Web
- **API / DB**：无；`contentJson` 节点属性兼容旧无 `language` 文档
