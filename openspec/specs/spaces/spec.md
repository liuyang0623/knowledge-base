# spaces Specification

## Purpose

管理知识库「空间」容器：登录用户可创建空间、查看自己加入的空间、更新名称/slug/描述，以及软归档空间（F-SPC-01），为页面与成员权限提供挂载点。

## Requirements

### Requirement: Create space with creator as admin

系统 MUST 允许已登录用户创建空间（名称、唯一 slug、可选描述）。创建成功后 MUST 将创建者写入该空间成员且角色为 `admin`，并返回空间公开字段。（PRD F-SPC-01）

#### Scenario: Successful create

- **WHEN** 已登录用户提交合法的 name 与未被占用的 slug
- **THEN** 系统创建空间、写入创建者为 admin 成员，并返回该空间信息

#### Scenario: Duplicate slug rejected

- **WHEN** 已登录用户使用已存在的 slug 创建空间
- **THEN** 系统拒绝创建并返回可区分的冲突错误

#### Scenario: Unauthenticated create rejected

- **WHEN** 未登录客户端请求创建空间
- **THEN** 系统返回未认证错误且不创建空间

### Requirement: List and get spaces for members

系统 MUST 允许已登录用户列出自己作为成员的空间；MUST 允许按 id 获取空间详情，且仅当请求者为该空间成员。默认列表 MUST 排除已归档空间，或提供明确查询参数以包含归档项（实现二选一并在 API 文档约定；默认排除）。（PRD F-SPC-01）

#### Scenario: List own spaces

- **WHEN** 已登录用户请求空间列表
- **THEN** 系统仅返回该用户为成员的未归档空间（默认）

#### Scenario: Get space as member

- **WHEN** 空间成员请求该空间详情
- **THEN** 系统返回该空间公开字段

#### Scenario: Get space as non-member forbidden

- **WHEN** 已登录但非该空间成员的用户请求空间详情
- **THEN** 系统拒绝（如 403/404，策略固定为不泄露存在性时可用 404）

### Requirement: Update space metadata

系统 MUST 允许空间 `admin` 更新名称、描述与 slug（slug 仍须全局唯一）。非 admin 成员 MUST NOT 成功更新。（PRD F-SPC-01）

#### Scenario: Admin renames space

- **WHEN** 空间 admin 提交合法的新名称或 slug
- **THEN** 系统更新并返回最新空间信息

#### Scenario: Non-admin cannot update

- **WHEN** 角色为 editor 或 viewer 的成员请求更新空间
- **THEN** 系统拒绝更新

### Requirement: Archive space

系统 MUST 支持空间 `admin` 将空间软归档（设置归档时间）；归档后默认列表不再展示该空间。非 admin MUST NOT 归档成功。（PRD F-SPC-01）

#### Scenario: Admin archives space

- **WHEN** 空间 admin 请求归档
- **THEN** 空间被标记为已归档，且默认列表不再包含它

#### Scenario: Non-admin cannot archive

- **WHEN** 非 admin 成员请求归档
- **THEN** 系统拒绝归档
