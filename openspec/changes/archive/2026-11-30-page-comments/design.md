# Design

## Context

- Prisma `comments`：`pageId`、`authorId`、`body`、`parentId`（自引用线程）。
- TECH_DESIGN 规划 `GET/POST /pages/:id/comments`；RightRail / Mobile Sheet「评论」为占位。
- MVP 产品默认：**整页**锚点（无 blockId 字段）。见 proposal.md — Why。
- 通知触发不在本变更（T-92）。

## Goals / Non-Goals

**Goals:** 列表线程 + 发表根/回复 API；工作区评论面板真数据。

**Non-Goals:** @、通知、编辑删除、块锚点、富文本。

## Decisions

1. **路由**（`requireUser` + 页面所属空间成员）：  
   - `GET /api/v1/pages/:pageId/comments` → `{ comments: CommentThread[] }`  
   - `POST /api/v1/pages/:pageId/comments` body `{ body: string, parentId?: string | null }` → `{ comment }`  
   - 页软删或不存在 → 404；非成员 → 404。

2. **线程形状**：  
   - `PublicComment`：`{ id, pageId, parentId, body, createdAt, updatedAt, author: { id, displayName, email? } }`  
   - 列表返回根数组，每项含 `replies: PublicComment[]`；根与回复均 `createdAt asc`（对话阅读顺序）。  
   - 仅一层回复（parent 必须是根）；若 parent 已是回复 → 400 `INVALID_PARENT`（避免深嵌套；或允许挂到根——选 **仅允许回复根评论**）。

3. **校验**：`body` trim 后 1–5000 字符；`parentId` 同 `pageId` 且 `parent.parentId == null`。

4. **写权限**：任意 `space` 成员（含 viewer）可 POST；与「协作评论」一致。

5. **UI**：`CommentsPanel`（类似 `BacklinksPanel`）  
   - props：`active`、`demo`；用 `workspace.activePageId`。  
   - 列表 + 底部输入框发根评论；回复用行内「回复」展开小输入。  
   - toast 失败；成功后 refetch 或本地 append。

6. **契约**：shared Zod + types；`api.listPageComments` / `createPageComment`。

## Risks / Trade-offs

- **[Risk] 仅一层回复** → MVP 足够；深线程后续再开。  
- **[Risk] viewer 可评** → 符合协作；若需收紧另 change。  
- **[Risk] 无删除** → 垃圾评论靠后续；可接受。

## Migration Plan

无新迁移。回滚：删路由与面板接线。

## Open Questions

- （无）整页锚点已由 TASKS 默认确认。
