# Tasks

## 1. Slash 扩展与菜单

- [x] 1.1 在 `packages/editor` 实现 Slash suggestion 扩展 + 命令列表 UI（过滤、键盘选择）；覆盖标题 1–3、有序/无序/待办列表、代码块、引用、分割线。`pnpm --filter @kb/editor typecheck` 通过
- [x] 1.2 接入 `createEditorExtensions` / `DocumentEditor`：可编辑启用、只读禁用；代码块内不触发；可选图片/页面链接命令委托既有流程。导出必要 API
- [x] 1.3 修正 placeholder 与文档（UI_LAYOUT 或 WEB_UI 一句）：`/` 可用；注明工具栏 → T-34、表格 → T-35

## 2. 验证

- [x] 2.1 桌面可编辑页：输入 `/` → 选列表/代码块等插入成功并自动保存；过滤词有效；Esc 关闭；viewer/只读无菜单。`pnpm --filter @kb/web typecheck` 通过
