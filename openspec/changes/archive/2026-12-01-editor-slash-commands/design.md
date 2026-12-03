# Design

## Context

见 `proposal.md` Why。已有 `@tiptap/suggestion` + tippy + ReactRenderer（`page-link` / `user-mention`）。StarterKit 已含 heading/list/code/blockquote/hr；TaskList 已注册。缺的是 `/` 触发的命令面板。

## Goals / Non-Goals

**Goals:**
- 与现有 suggestion UX 一致的 Slash 菜单
- 命令执行用 TipTap chain（`toggleHeading` / `toggleBulletList` / `toggleTaskList` / `setCodeBlock` 等）
- 只读不注册或禁用 suggestion

**Non-Goals:**
- 工具栏样式（T-34）、表格节点（T-35）、完整 i18n 框架

## Decisions

1. **Extension：`SlashCommands`（或 `kbSlash`）**  
   - `char: '/'`，PluginKey 独立；过滤 title/keywords  
   - 列表 UI：轻量 React 列表（对齐 PageLinkList），键盘导航  
   - 插入前删除 `/query` range（suggestion 的 `range`）

2. **命令集（一期）**  
   - H1–H3、bullet、ordered、task、codeBlock、blockquote、horizontalRule  
   - 可选：image → 回调 `onSlashImage`；pageLink → 插入 `[[` 或调 `triggerPageLinkSuggest`  
   - 表格：本变更不实现节点；菜单不展示或标注「即将」但不插入半残节点

3. **注册点**  
   - `createEditorExtensions` 在 `editable` 场景默认开启；DocumentEditor 只读时可不注册或 suggestion 内 `allow` 返回 false

4. **样式**  
   - tippy 浮层 + 现有 token（bg-popover / border）；详细工具栏视觉留给 T-34

## Risks / Trade-offs

- [`/` 在链接/代码中误触] → `allow` 根据 parent node 限制（如 codeBlock 内禁用）  
- [与中文输入法冲突] → 以 suggestion 默认为准；若严重再开 follow-up  

## Migration Plan

纯前端；无 migrate。
