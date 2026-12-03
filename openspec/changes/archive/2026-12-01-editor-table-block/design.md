# Design

## Context

见 `proposal.md`。现状：无 `@tiptap/extension-table*`；Slash/工具栏无表格；`contentJson` 可存任意 TipTap 节点，API 无需改。

## Goals / Non-Goals

**Goals:**
- 可插入、可编辑单元格、可增删行列
- Slash + 桌面工具栏入口
- 只读可看

**Non-Goals:**
- 合并单元格、列宽持久化、CSV 导入

## Decisions

1. **依赖**  
   - `@tiptap/extension-table`、`table-row`、`table-header`、`table-cell`（与当前 TipTap 2.x 对齐）  
   - `Table.configure({ resizable: false })` 一期（避免复杂手柄）

2. **扩展注册**  
   - `createEditorExtensions` 加入 Table + Row + Header + Cell  
   - 导出 `insertDefaultTable(editor)`（如 3×3，首行 header）

3. **入口**  
   - Slash：`table` 命令 → `insertTable`  
   - 工具栏：Table 图标 → 同 helper；`lightEdit` 可省略或收入「更多」级（默认桌面完整；移动可仅 Slash）

4. **行列操作 UI**  
   - 优先：选中表格内时在工具栏旁显示「+行 / -行 / +列 / -列」小组（或 Bubble 简条）  
   - 备选：依赖 TipTap 命令 + 右键（一期不做原生 context menu）  
   - 选用工具栏上下文按钮，避免新浮动层复杂度

5. **样式**  
   - `.kb-prose table`：全宽、边框、th/td padding；dark 边框用 token

## Risks / Trade-offs

- [包体积] → 仅官方 table 套件  
- [移动难点选] → lightEdit 可不放工具栏表按钮，保留 Slash  
- [删光行列] → 命令层限制最少 1 行 1 列  

## Migration Plan

纯前端依赖；旧文档无 table 不受影响。回滚：卸扩展与入口。
