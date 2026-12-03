# Design

## Context

见 `proposal.md`。现状：`PageBodyEditor` 仅有零散「链接/图片」ghost 按钮；块级切换依赖 Slash/快捷键。TipTap `editor.isActive` / `chain().toggleX()` 已足够驱动工具栏。

## Goals / Non-Goals

**Goals:**
- 桌面常驻工具条：标记 + 常用块 + 链接/图片
- 统一视觉（分组分隔、图标、激活态）
- 移动 lightEdit 精简版不挡主路径

**Non-Goals:**
- 完整 Notion 浮动菜单体系；表格按钮（T-35）

## Decisions

1. **组件：`EditorFormattingToolbar`（apps/web）**  
   - props：`editor: Editor | null`、`editable`、`onInsertPageLink`、`onInsertImage`、`compact?`  
   - 订阅 `selectionUpdate` / `transaction` 刷新 `isActive`  
   - 控件：Bold、Italic、H2（或 H1–H3 下拉简化为 H2+H3 两键）、Bullet、Ordered、Task、CodeBlock、Blockquote；分隔后 Link、Image  

2. **样式**  
   - 单行 `kb-glass`/`border` 条；`Button` `size=icon-sm` + `data-active`；组间 `Separator` 或竖线  
   - 内联关键样式作兜底（对齐 Slash 列表教训），并补 globals 类名  

3. **移动**  
   - `lightEdit`：保留粗斜体 + 列表/待办缩略，链接图片仍在「更多」或工具栏末尾  

4. **与 Slash**  
   - 并存；工具栏不替换 `/`

## Risks / Trade-offs

- [选区刷新频繁] → 仅在 editor 事件时 setState，避免每 key 全树重渲染  
- [移动横向溢出] → compact 换行或横向滚动  

## Migration Plan

纯前端；无 migrate。
