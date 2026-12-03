# Tasks

## 1. 编辑器表格内核

- [x] 1.1 为 `@kb/editor` 添加 TipTap table 相关依赖与扩展注册；导出 `insertDefaultTable`（默认约 3×3，含表头）。验证：typecheck；扩展可创建
- [x] 1.2 Slash 增加「表格」命令并执行插入。验证：过滤词「表格」/table 命中；单测或手工

## 2. Web 入口与样式

- [x] 2.1 桌面格式工具栏增加表格插入；表格内显示增删行/列控件（或等价可达入口）。验证：可插入并改行列后仍可编辑
- [x] 2.2 `.kb-prose` 表格样式（边框/间距；深浅色）。验证：只读页表格可读
- [x] 2.3 更新 `docs/UI_LAYOUT.md`、`docs/TECH_DESIGN.md`、PRD F-EDT-09 状态。验证：文档一致

## 3. 验证

- [x] 3.1 `pnpm --filter @kb/editor` 与 `@kb/web` typecheck；手工：Slash/工具栏插入 → 改单元格 → 增删行列 → 保存刷新仍在；viewer 只读无写入口

## Workflow follow-up

- archive 前 Sync `page-editor`；T-35 标 done
