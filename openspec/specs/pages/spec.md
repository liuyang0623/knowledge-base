# pages Specification

## Purpose

在空间内管理页面：创建（可挂父页）、列表/详情、更新标题/父级/状态与正文 JSON、软删除，并按空间角色强制鉴权；暴露更新人与时间等元信息（F-PAG-01/04/05/06）。

## Requirements

### Requirement: Create page under space

系统 MUST 允许空间 `editor` 或 `admin` 创建页面，提供标题，可选同空间内未删除的父页面 id，可选初始状态（默认 `draft`）。创建时 MUST 记录 `createdBy`/`updatedBy` 为当前用户。`viewer` MUST NOT 创建成功。父页面不属于该空间或已删除时 MUST 拒绝。（PRD F-PAG-01、F-PAG-05）

#### Scenario: Create root page

- **WHEN** editor/admin 在空间下提交合法标题且不指定父页
- **THEN** 系统创建 `draft`（或请求指定状态）页面并返回公开字段与元信息

#### Scenario: Create child page

- **WHEN** editor/admin 指定同空间未删除父页 id
- **THEN** 系统创建子页面且 `parentId` 指向该父页

#### Scenario: Viewer cannot create

- **WHEN** viewer 请求创建页面
- **THEN** 系统拒绝（403）

#### Scenario: Invalid parent rejected

- **WHEN** 父页不存在、已删除或不属于该空间
- **THEN** 系统拒绝创建

### Requirement: List and get pages

系统 MUST 允许空间成员列出该空间未软删页面（含 `parentId` 以便组树），并按 id 获取未删除页面详情（含 `contentJson` 与元信息）。非成员 MUST NOT 成功读（404）。默认列表 MUST 排除已软删页面。（PRD F-PAG-01、F-PAG-06）

#### Scenario: Member lists pages

- **WHEN** 成员请求空间页面列表
- **THEN** 返回未删除页面摘要（含 parentId、status、updatedAt、updatedBy 等约定字段）

#### Scenario: Member gets page

- **WHEN** 成员请求未删除页面详情
- **THEN** 返回完整公开字段含 contentJson 与创建/更新人信息

#### Scenario: Non-member cannot read

- **WHEN** 非成员请求列表或详情
- **THEN** 系统拒绝（404）

### Requirement: Update page metadata and status

系统 MUST 允许 `editor|admin` 更新标题、父级、`draft|published` 状态，以及可选 `contentJson`。更新 MUST 刷新 `updatedBy` 与 `updatedAt`。改父级时父页约束同创建，并且 MUST 拒绝把页面移到自身或其后代之下（400 `INVALID_PARENT`）。`viewer` MUST NOT 更新成功。当更新包含 `contentJson`，或将状态变为 `published` 时，系统 MUST 按 `page-versions` 能力写入版本快照。（PRD F-PAG-05、F-PAG-06、F-VER-01）

#### Scenario: Publish page

- **WHEN** editor 将状态改为 `published`
- **THEN** 系统保存状态并更新更新人/时间，且产生对应版本快照

#### Scenario: Viewer cannot update

- **WHEN** viewer 请求更新
- **THEN** 系统拒绝（403）

#### Scenario: Content update creates snapshot

- **WHEN** editor 提交含 `contentJson` 的更新且成功
- **THEN** 页面更新成功且存在对应版本快照行

#### Scenario: PATCH into descendant is rejected

- **WHEN** editor 通过 PATCH 把页面 A 的 `parentId` 设为 A 的子页 B
- **THEN** 返回 400 `INVALID_PARENT`，A 的 `parentId` 不变

### Requirement: Soft delete page

系统 MUST 允许 `editor|admin` 软删除页面（设置删除时间）；软删后默认列表与详情不可见。`viewer` MUST NOT 删除成功。子页面处理：MVP MUST 拒绝删除仍有未删除子页的页面，或一并软删子树——实现选定 **拒绝删除仍有未删子页的页面**（更简单，避免误删树）。（PRD F-PAG-04）

#### Scenario: Soft delete leaf page

- **WHEN** editor/admin 删除无未删子页的页面
- **THEN** 页面被标记删除且默认不可再读

#### Scenario: Delete blocked when children exist

- **WHEN** 页面仍有未删除子页
- **THEN** 系统拒绝删除并返回可区分错误
