# Tasks

## 1. 编辑器 pageLink

- [x] 1.1 `@kb/editor`：新增 `pageLink` inline 节点（attrs：`pageId`、`title`）；序列化带 `data-page-id`；与现有 URL Link 并存（typecheck 通过）
- [x] 1.2 `[[` 触发 suggestion：过滤候选页、选中插入节点并清触发文本；提供 `onOpenPage` / 页面列表注入接口（单元或手动在编辑器冒烟）

## 2. Web 工作区

- [x] 2.1 `PageBodyEditor`：注入同空间页面列表与 `selectPage`；可编辑时启用 `[[`/可选工具栏入口；viewer 无插入入口但可点击跳转
- [x] 2.2 样式：页面链接可辨识（区别于外链）；点击跳转更新侧栏选中与 `?page=`（手动验证）

## 3. 文档与验证

- [x] 3.1 更新 `docs/TECH_DESIGN.md`（pageLink 节点约定）、`docs/TASKS.md` T-50 状态；PRD F-EDT-05 可标进行中/完成说明
- [x] 3.2 冒烟：editor 插入链接 → 自动保存 → 刷新仍在；点击跳转；viewer 可点不可插；目标软删时仍展示芯片

## Workflow follow-up

- archive 时把 delta 合入 `openspec/specs/page-editor`
