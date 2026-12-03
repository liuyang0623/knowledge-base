# Proposal

## Why

Slash 与工具栏已覆盖「看得见的插入」，但习惯 Markdown 的用户仍期望行首 `#` / `-` / `` ``` `` 等即时成块。T-32（F-EDT-06）补齐键盘快捷输入，并与 T-36 代码语言白名单衔接。

## What Changes

- 可编辑正文支持常见 Markdown 输入规则：标题 `#`–`###`、无序 `-`/`*`、有序 `1.`、引用 `>`、分割线 `---`/`***`、代码围栏 `` ``` ``（可带语言）、待办 `- [ ]` / `- [x]`（及等价）
- 行内：粗体/斜体/行内代码等 StarterKit 已有规则保持可用；缺口则补齐
- `` ```lang `` 触发代码块时写入 `language`（经 `normalizeCodeLanguage`）；未知语言回退 plaintext
- 只读/`viewer` 不生效（不可编辑）
- 更新 `page-editor` 规格与 UI_LAYOUT / TASKS（T-32）简述

## Non-goals

- 整篇 Markdown 粘贴导入 / 双向 Markdown 源码模式
- 表格 Markdown（`|`）→ T-35
- 改 API/DB；不重做 Slash/工具栏

## PRD

- **F-EDT-06** Markdown 快捷输入
- 衔接 **F-EDT-10** 代码语言

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`：Markdown 输入规则与围栏语言行为

## Impact

- **packages/editor**：扩展/InputRule（可能扩展 `KbCodeBlock`）；单测
- **apps/web**：几乎无 UI；文档一句
- **桌面/移动**：同一 Web 编辑器；`viewer` 无效
