# Design

## Context

- `spaces-crud` 已落地：`space_members`、创建者=admin、`requireSpaceMember` / `requireSpaceAdmin`。
- 尚无成员 CRUD 路由与 Web 管理页；后续页面 API（T-22）将复用同一鉴权辅助。

## Goals / Non-Goals

**Goals:**

- REST：列表 / 按邮箱添加 / 改角色 / 移除 / 退出
- 始终 ≥1 名 admin；服务端强制
- Web 最小成员管理 UI

**Non-Goals:**

- 未注册邮箱邀请、批量导入、审计 UI、通知

## Decisions

### 1. 添加方式：邮箱查找已验证用户

- Body：`{ email, role }`（email normalize trim+lower）。
- 查找 `users`：`email` 匹配且 `emailVerifiedAt` 非空；否则 **`400 USER_NOT_FOUND`**（不区分不存在与未验证，降低枚举细节）。
- 已存在 membership → `409 ALREADY_MEMBER`。
- 不用邀请 token；与 Non-goals 一致。

### 2. API

| 方法 | 路径 | 角色 |
|---|---|---|
| GET | `/api/v1/spaces/:spaceId/members` | 成员 |
| POST | `/api/v1/spaces/:spaceId/members` | admin |
| PATCH | `/api/v1/spaces/:spaceId/members/:userId` | admin（改 `role`） |
| DELETE | `/api/v1/spaces/:spaceId/members/:userId` | admin 移除他人；或 `userId===self` 退出 |

错误：`403 FORBIDDEN`、`404 NOT_FOUND`（空间/成员）、`409 LAST_ADMIN`、`409 ALREADY_MEMBER`。

响应成员项：`{ userId, role, user: PublicUser, createdAt }`。

### 3. 最后一名 admin 守卫

```text
countAdmins(spaceId) 
if target.role==admin && nextRole!=admin && count==1 → 409 LAST_ADMIN
if delete/leave target.role==admin && count==1 → 409 LAST_ADMIN
```

放 `lib/space-auth.ts` 或 `lib/space-members.ts`。

### 4. 鉴权复用

- 列表 / 退出：`requireSpaceMember`
- 添加 / 改角色 / 移除他人：`requireSpaceAdmin`
- 可选：`requireMinRole(role)` 留给 T-22（本变更可不引入，仅文档约定 editor 可写页、viewer 只读）

### 5. Web

- 路由：`/spaces/[id]/members`
- 从 `/spaces` 列表链入「成员」
- 表单：邮箱 + 角色；列表改角色下拉、移除；「退出空间」对当前用户

### 6. Schema

- 无 Prisma 迁移；沿用 `space_members`。
- shared：`addSpaceMemberSchema`、`updateSpaceMemberRoleSchema`。

## Risks / Trade-offs

- [仅已注册用户] → MVP 可接受；邀请链接另开 change  
- [邮箱枚举] → 仅 admin 可调用添加；错误信息不区分未验证细节（统一不可添加）  
- [无通知] → 被加者需自行知悉；后续 F-NTF-E04  

## Migration Plan

无 DB 迁移。回滚：删路由与 Web 页。

## Open Questions

- 是否允许 admin 修改自己的角色（只要不是唯一 admin）— **允许**。
