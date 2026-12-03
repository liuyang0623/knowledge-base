# Proposal
## Why
整页评论（T-90）只能新增，讨论完的线程会一直留在面板里，和仍待处理的讨论混在一起，页面评论一多就很难看出哪些还没解决（F-CMT-03）。PRD 原本把「已解决」限定在块级评论之后，本变更改为先在整页评论上落地：状态挂在根评论上，将来升级块级/选区评论时可以沿用。
## What Changes
- 数据：`comments` 新增 `resolved_at`、`resolved_by_id`（仅根评论使用）
- API：
  - `POST /comments/:id/resolve`、`POST /comments/:id/reopen`（幂等）
  - 权限：线程发起人（根评论作者，含 viewer）或空间 `editor|admin`
  - 只能对根评论操作；对回复操作返回 400
  - 回复一条已解决的线程时，线程在同一事务内自动重新打开
- 列表接口：根评论返回 `resolvedAt` 与 `resolvedBy`
- Web 评论面板（桌面右栏与移动 Sheet）：
  - 有权限时每个线程显示「解决」
  - 已解决线程默认隐藏；顶部显示「已解决 N 条 · 显示」开关
  - 显示时已解决线程弱化，标注「已解决 · 谁 · 何时」，提供「重新打开」；「回复」仍可用
- 文档：PRD F-CMT-03 去掉「块级时」限定；TASKS T-94 改说明
## Non-goals
- 块级/选区评论锚点（PRD 二期）
- 解决/重新打开的通知
- 评论编辑、删除
- 首页「我参与评论的」按解决状态过滤
## PRD 覆盖
- **F-CMT-03** 标记已解决（本变更起适用于整页评论）
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `page-comments`：列表带解决状态；回复自动重新打开；新增解决/重新打开接口与面板行为
## Impact
- **数据**：迁移新增两列与外键（`resolved_by_id → users`，删除用户时置空）
- **API**：`routes/comments.ts`、`lib/public-comment.ts`
- **shared / api-client**：`PublicComment` 新字段、两个方法
- **Web**：`comments-panel.tsx`
- **桌面 / 移动壳**：同 Web，无原生改动
