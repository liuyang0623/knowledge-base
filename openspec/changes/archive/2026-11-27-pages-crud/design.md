# Design

## Context

- 空间 / 成员 RBAC 已落地；`pages` 表已有但无 `deletedAt`、无业务路由。
- T-22 交付 API + 最小 Web；树 UI = T-23；自动保存体验 = T-30。

## Goals / Non-Goals

**Goals:** CRUD + 软删 + draft/published + 元信息；角色：读=成员，写=editor|admin。

**Non-goals:** 树 UX、排序拖拽、版本、链接解析、硬删。

## Decisions

### 1. 软删字段

- `pages.deleted_at DateTime?`
- 默认查询 `deletedAt: null`
- `DELETE /api/v1/pages/:id` → 设 `deletedAt=now()`，更新 `updatedById`

### 2. 角色

| 操作 | 最低角色 |
|---|---|
| list / get | member |
| create / patch / soft-delete | editor 或 admin |

在 `space-auth.ts` 增加 `requireSpaceEditor`（admin 亦通过）。

### 3. API

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/spaces/:spaceId/pages` | 创建 |
| GET | `/spaces/:spaceId/pages` | 列表（扁平，含 parentId） |
| GET | `/pages/:id` | 详情 |
| PATCH | `/pages/:id` | 更新 |
| DELETE | `/pages/:id` | 软删 |

响应页：`id, spaceId, parentId, title, status, contentJson?, sortOrder, createdAt, updatedAt, createdById, updatedById`；列表可省略大 `contentJson` 或给空摘要——**列表用 PageSummary（无 contentJson），详情含 contentJson**。

错误：`403 FORBIDDEN`、`404 NOT_FOUND`、`400 INVALID_PARENT`、`409 HAS_CHILDREN`。

### 4. 父页校验

```text
parentId null → OK
else load parent: same spaceId && deletedAt null && id != self（更新时）
```

### 5. contentJson

- 创建默认 `{}`；PATCH 可写（供后续编辑器）；本变更 Web 可不提供富编辑，仅标题/状态。

### 6. Web

- `/spaces/[id]/pages`：列表、新建、改状态、软删（ConfirmDialog）
- 空间列表或成员页链到「页面」

## Risks / Trade-offs

- [拒绝有子则删] → 用户需先删子页；可接受 MVP  
- [列表无树] → T-23 组树  

## Migration Plan

1. 迁移 `deleted_at`  
2. 部署 API → Web  
3. 回滚：删路由 + 回滚列  

## Open Questions

- 无（子树删除策略已在 spec 固定为拒绝有子）。
