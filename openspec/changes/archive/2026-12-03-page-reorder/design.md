# Design
## Context
- `Page.sortOrder Int @default(0)`；列表按 `sortOrder, createdAt` 排序；客户端 `buildPageTreeRows` 同序。新建页都是 0，实际顺序由创建时间决定。
- `PATCH /pages/:id` 已可改 `parentId`/`sortOrder`，但只校验「非自身、父页存在于同空间」，无环检测。
- Web 没有 dnd 依赖。
## Goals / Non-Goals
**Goals:** 稳定的同级排序；安全改父级；桌面与移动同一套操作。
**Non-goals:** 拖拽、跨空间、版本快照、实时同步。
## Decisions
### 1. 专用 move 端点，服务端重排
`POST /pages/:id/move`，body：
```json
{ "parentId": "uuid | null", "index": 0 }
```
- `index`：在目标父级的未删子页（不含自身）中的插入下标，范围 `0..n`；省略表示追加到末尾；越界按 `VALIDATION_ERROR`（400）。
- 事务内：取目标父级下未删兄弟（排除自身，按现有顺序），插入自身，整体重写 `sortOrder = 0..n-1`（只更新值有变化的行）。若父级改变，旧父级的剩余兄弟不必重排（相对顺序不变）。
- 更新 `updatedById`；不写版本、不改出链。
- 返回 `{ pages: PageSummary[] }`（受影响的兄弟），客户端合并刷新。
选择整数重排而不是分数/间隔索引：页面规模小，整数 `sortOrder` 已在 schema 中，无需迁移；代价是并发移动可能互相覆盖，MVP 接受 last-write-wins。
### 2. 环检测
- 新增 `assertNotDescendant(spaceId, pageId, newParentId)`：从 `newParentId` 沿 `parentId` 向上走（同空间、未删），遇到 `pageId` 则抛 `INVALID_PARENT`（400）。设深度上限（如 1000）防脏数据死循环。
- `move` 与 `PATCH parentId` 共用。
### 3. 权限与错误
- `requireSpaceEditor`（editor|admin），viewer 与非成员沿用现有 403/404 行为，不新增错误码。
- 目标父级必须同空间且未删，否则 `INVALID_PARENT`。
### 4. Web 交互
- 桌面 `PageTree`：行内「⋯」菜单（`canEdit` 才渲染）：上移、下移（边界禁用）、移动到…。
- 「上移/下移」由客户端用同级列表算出 `index` 调 `movePage`。
- 「移动到…」对话框：用 `buildPageTreeRows` 缩进列出候选父页，另有「根级」；排除自身及后代；选中后追加到该父级末尾。
- 移动端 `MobileShell` 列表复用同一菜单与对话框组件。
- 成功：刷新 `workspace.pages`，选中态不变；失败：`toast.error`。移动无需确认弹窗（可逆操作）。
### 5. 辅助函数
`lib/page-tree.ts` 新增 `getDescendantIds(pages, id)`、`getSiblings(pages, id)`，并有单测。
## Risks
- 并发移动互相覆盖：MVP 可接受，刷新后可见。
- 旧数据兄弟 `sortOrder` 均为 0：首次对某兄弟组移动时，按现有展示顺序整体重写，视觉顺序不跳变。
## Rollback
无迁移；回滚即移除端点与 UI。已重写的 `sortOrder` 保持有效。
