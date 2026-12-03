# Tasks

## 1. 工具栏实现

- [x] 1.1 新增 `EditorFormattingToolbar`：粗体/斜体、列表/待办、标题或代码/引用等块级切换；`isActive` 激活态；桌面收入链接与图片。接入 `PageBodyEditor`（替换散落按钮）
- [x] 1.2 工具栏样式：分组、图标热区、激活/禁用；`lightEdit` 精简布局。必要时补 globals / 内联兜底
- [x] 1.3 更新 `docs/UI_LAYOUT.md`（及 WEB_UI 一句若需要）；`viewer` 无写工具栏

## 2. 验证

- [x] 2.1 桌面可编辑：工具栏切换粗体/列表可见激活态；图片/链接可用；只读无工具栏。`pnpm --filter @kb/web typecheck` 通过
