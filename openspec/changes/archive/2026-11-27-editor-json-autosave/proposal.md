# Proposal

## Why

页面树工作区已就绪，但中央区仍是 `contentJson` 占位，无法真正编辑。需接入 Tiptap 基础块与防抖自动保存（F-EDT-01/04、NF-02/05），形成可写知识库闭环。

## What Changes

- 工作区桌面/移动详情用 `@kb/editor` 的 `DocumentEditor` 加载/编辑 Tiptap JSON
- 内容变更防抖后 `PATCH /pages/:id` 写 `contentJson`；保存中/成功/失败状态可见（失败 toast，可重试）
- `editor|admin` 可写；`viewer` 只读展示（为 T-31 打底，本变更至少按角色设 `editable`）
- 可选：标题内联编辑同样走 PATCH；不扩新 API（沿用现有 pages PATCH）
- 文档回写 TECH_DESIGN 保存序列为已落地

## Non-goals

- Slash 命令菜单（**T-33**）、Markdown 快捷增强（**T-32**）
- 图片上传插入（**T-41**，依赖 T-40）
- 页面链接块 / `[[ ]]`（**T-50**）
- 版本快照（**T-100**）、Yjs 共编（**T-303**）
- 完整 viewer 只读 UX 打磨文案/水印（**T-31** 可再细化；本变更禁止 viewer 写出）

## PRD 覆盖

- **F-EDT-01** 块编辑基础排版（StarterKit：段落/标题/列表/代码块等已有扩展）
- **F-EDT-04** 自动保存（防抖）
- **NF-02** 失败可见提示与重试
- **NF-05** MVP 后写覆盖（无乐观锁字段）

## Capabilities

### New Capabilities

- `page-editor`: 页面正文的 Tiptap 编辑、JSON 持久化与自动保存反馈

### Modified Capabilities

- `page-tree`: 工作区内容区从占位改为可编辑编辑器（行为变更）

## Impact

- **Web**：`EditorPane` / 移动详情；autosave hook；保存状态 UI
- **packages/editor**：必要时补 `setContent` 同步、样式类名；依赖已有 Tiptap
- **API**：无新路由；复用 `PATCH /pages/:id` + `requireSpaceEditor`
- 桌面/移动同 Web
