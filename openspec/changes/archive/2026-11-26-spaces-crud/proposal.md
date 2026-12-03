# Proposal

## Why

认证已就绪，但知识库仍无「空间」容器，页面树与权限无处挂载。需先落地空间的创建 / 重命名 / 归档与列表，作为后续成员 RBAC 与页面 CRUD 的前置（F-SPC-01）。

## What Changes

- 空间创建：名称、slug、可选描述；创建者自动成为该空间 `admin`
- 当前用户可列出自己加入的空间；可按 id 获取详情（须为成员）
- 重命名 / 更新描述 / 改 slug（受唯一约束）；**归档**为软归档（`archivedAt`），默认可从列表过滤
- Web：空间列表与创建/编辑/归档入口；顶栏空间名可切到真实数据（最小）
- 扩展 shared Zod / api-client；Prisma 为 `spaces` 增加归档字段并迁移

## Non-goals

- 邀请/移除成员、改角色完整 UI/API（**T-21** `space-members-rbac`）
- 页面树与页面 CRUD（T-22+）
- 空间永久物理删除、回收站恢复 UI（归档即可；恢复可同更新接口清 `archivedAt` 或后续 change）
- 公开外链空间、计费、配额
- 个人资料 / 对象存储（T-12 / T-40）

## PRD 覆盖

- **F-SPC-01** 创建 / 重命名 / 归档空间  
- 创建时写入 `space_members`（admin）为最小必要，完整成员管理归 F-SPC-02 / T-21

## Capabilities

### New Capabilities

- `spaces`: 空间生命周期（创建、读列表/详情、更新、归档）及创建者初始成员关系

### Modified Capabilities

- （无）

## Impact

- **API** `services/api`：`/spaces` 路由；依赖已有 Session / `requireUser`
- **DB**：`spaces.archived_at`（迁移）
- **shared / api-client**：空间 schema 与客户端方法
- **Web** `apps/web`：空间管理页或面板；影响桌面壳展示空间名（移动端可只列入口）
- **后续**：T-21 在本能力之上扩成员 API；T-22 页面挂 `spaceId`
