# Proposal

## Why

空间已可创建，但除创建者外无法加人、改角色或移除成员；后续页面读写也缺少完整的服务端成员鉴权面。需落地 F-SPC-02 成员与角色，并强化 NF-03 水平隔离。

## What Changes

- 空间成员列表（含用户公开字段与角色）
- admin 按**已注册邮箱**添加成员并指定 `admin|editor|viewer`
- admin 更改成员角色、移除成员；禁止去掉空间「最后一个 admin」
- 成员可主动退出（若非唯一 admin）
- 扩展 `requireSpaceAdmin` / 可选 `requireSpaceRole`；Web 最小成员管理页
- shared Zod / api-client 对齐

## Non-goals

- 向未注册邮箱发邀请链接 / 邮件邀请流（仅已有账户）
- 页面级 ACL、外部分组同步、审计日志 UI
- 成员变更站内通知（F-NTF-E04，P2）
- 顶栏切换当前空间、页面树（T-22+）

## PRD 覆盖

- **F-SPC-02** 空间成员与角色  
- **NF-03** 水平越权（跨空间读写拒绝）的成员管理侧覆盖

## Capabilities

### New Capabilities

- `space-members`: 空间成员的列出、添加、改角色、移除/退出，及角色约束

### Modified Capabilities

- （无；既有 `spaces` 的创建者=admin / 写操作 admin 校验保持不变）

## Impact

- **API** `services/api`：`/spaces/:id/members` 路由；复用 `lib/space-auth.ts`
- **shared / api-client**：成员请求与响应类型
- **Web**：`/spaces/[id]/members`（或等价）管理 UI；桌面/移动随 Web
- **DB**：沿用 `space_members`，无新表（除非实现中发现需索引说明）
