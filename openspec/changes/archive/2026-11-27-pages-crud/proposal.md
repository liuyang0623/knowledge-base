# Proposal

## Why

空间与成员已就绪，但尚无页面实体 API，无法建树、发草稿/发布或软删。需落地页面 CRUD 与元信息（F-PAG-01/04/05/06），作为页面树 UI（T-23）与编辑器存取（T-30）的前置。

## What Changes

- 在空间下创建页面（可选 `parentId`）；默认 `draft`、空 `contentJson`
- 成员可读列表/详情；`editor|admin` 可更新标题/父级/状态/内容 JSON；软删
- 元信息：`createdBy` / `updatedBy`、时间戳随写操作更新
- Prisma 增加 `deletedAt`；默认列表排除已删
- shared / api-client；Web 最小列表页便于冒烟（完整树 UI 归 T-23）

## Non-goals

- 页面树拖拽/排序 UX（**T-23** / **T-24**）
- 编辑器自动保存与块编辑体验（**T-30**）
- 出链解析、反向链接、搜索、版本快照
- 硬删除、跨空间移动

## PRD 覆盖

- **F-PAG-01** 创建（可指定父页）  
- **F-PAG-04** 软删  
- **F-PAG-05** 草稿 / 已发布  
- **F-PAG-06** 更新人、更新时间  
- （F-PAG-02 树展示留给 T-23；本变更提供列表数据）

## Capabilities

### New Capabilities

- `pages`: 空间内页面的创建、读列表/详情、更新元信息与状态、软删除，及基于空间角色的读写鉴权

### Modified Capabilities

- （无）

## Impact

- **API** `services/api`：`/spaces/:id/pages`、`/pages/:id`；复用 `space-auth`
- **DB**：`pages.deleted_at`
- **shared / api-client / Web**：类型与最小管理页；桌面/移动随 Web
