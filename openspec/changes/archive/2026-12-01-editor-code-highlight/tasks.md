# Tasks

## 1. 编辑器高亮内核

- [x] 1.1 在 `@kb/editor` 接入 `CodeBlockLowlight` + `lowlight`：关闭 StarterKit `codeBlock`；注册白名单语言与别名；导出语言列表 / `normalizeCodeLanguage`。验证：单元测试覆盖 normalize 与扩展可创建（或现有 editor 测试仍绿）
- [x] 1.2 `DocumentEditor` / extensions 接线；旧无 `language` 文档可打开。验证：包内 typecheck 通过

## 2. Web UI 与样式

- [x] 2.1 可编辑态语言选择（代码块角标/块内控件）；变更 `setCodeBlock`/`updateAttributes` 并进入自动保存；只读无选择器但仍高亮。验证：桌面可改语言并刷新后保持
- [x] 2.2 深浅色高亮主题挂入 `globals.css` / `.kb-prose`。验证：切换深色后代码块仍可读
- [x] 2.3 更新 `docs/PRD.md`（F-EDT-10）、`docs/TASKS.md`（T-36）、`docs/UI_LAYOUT.md`（及 TECH 一句若需要）。验证：文档与实现一致

## 3. 验证

- [x] 3.1 `pnpm --filter @kb/editor` 与 `@kb/web` typecheck；手工：插入代码块 → 选 python/js → 高亮可见；viewer 只读有色无选择器

## Workflow follow-up

- archive 前 Sync 合入 `page-editor` main specs；TASKS 将 T-36 标 done
