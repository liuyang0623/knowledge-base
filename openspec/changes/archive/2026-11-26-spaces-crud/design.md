# Design

## Context

- 认证与 Session 已落地（`user-auth`）；Prisma 已有 `spaces` / `space_members`，尚无 `archivedAt`、无业务路由。
- 动机与范围见 `proposal.md`；行为见 `specs/spaces/spec.md`。
- T-21 将扩成员邀请/改角色；本变更仅需「创建者 = admin」与「写操作校验 admin」。

## Goals / Non-Goals

**Goals:**

- REST：创建 / 列表 / 详情 / 更新 / 归档
- 成员范围隔离：非成员不可读详情；默认列表不含归档
- Web 最小管理 UI + 顶栏展示当前/可选空间

**Non-Goals:**

- 完整成员 CRUD、页面树、搜索
- 硬删除与归档恢复独立产品流（可选：`PATCH` 清 `archivedAt` 留给后续）

## Decisions

### 1. 归档模型

- 字段：`spaces.archived_at DateTime?`（null = 活跃）。
- `POST /spaces/:id/archive` 或 `PATCH` 设 `archivedAt=now()`；选 **`POST /api/v1/spaces/:id/archive`** 语义清晰。
- 列表：`GET /spaces?includeArchived=true` 可选；默认 `archived_at IS NULL`。

### 2. 授权辅助

```text
requireUser → load membership(spaceId, userId)
requireSpaceMember / requireSpaceAdmin(role in admin)
```

- 详情：任意成员  
- 更新 / 归档：仅 `admin`  
- 非成员读详情：统一 **404**（不暴露存在）

### 3. API

| 方法 | 路径 | 角色 |
|---|---|---|
| POST | `/api/v1/spaces` | 登录用户 |
| GET | `/api/v1/spaces` | 登录；仅自己的成员空间 |
| GET | `/api/v1/spaces/:id` | 成员 |
| PATCH | `/api/v1/spaces/:id` | admin |
| POST | `/api/v1/spaces/:id/archive` | admin |

错误体同现有 `{ error: { code, message } }`。  
slug 冲突：`409 SLUG_TAKEN`。

创建事务：`space` + `space_member(admin)` 同事务。

### 4. Schema / shared

- Prisma 迁移加 `archivedAt`。
- Zod：扩展 `updateSpaceSchema`；响应类型 `PublicSpace`（id、name、slug、description、archivedAt、createdAt、updatedAt；可选 `role` 在列表项）。

### 5. Web

- 路由：`/spaces` 列表 + 创建表单；行内重命名/归档。
- 顶栏「产品」占位改为当前空间名或链接到 `/spaces`。
- 登录门禁：未登录访问 `/spaces` 可 redirect `/login`（顺手加强，不扩 scope）。

### 6. 与 T-21 边界

- 本变更不暴露 `POST /spaces/:id/members`。
- `requireSpaceAdmin` 可放 `lib/space-auth.ts`，T-21 复用。

## Risks / Trade-offs

- [slug 全局唯一] → 跨空间不可重名；可接受 MVP；二期可改 space-scoped  
- [无恢复归档 UI] → admin 可用后续 PATCH；本变更可不做 unarchive  
- [404 vs 403] → 选 404 减少枚举  

## Migration Plan

1. 迁移 `archived_at`  
2. 部署 API → Web  
3. 回滚：删路由 + 回滚列（注意已有归档数据）

## Open Questions

- 顶栏是否持久化「当前 spaceId」到 localStorage — 实现时可用 query `?space=` 或 localStorage，不改 spec。
