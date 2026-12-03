# space-members Specification

## Purpose

管理空间成员与角色（admin / editor / viewer）：列出、添加、改角色、移除与退出，服务端强制鉴权，并保证空间始终至少一名 admin（F-SPC-02、NF-03）。

## Requirements

### Requirement: List space members

系统 MUST 允许空间成员列出该空间全部成员，返回用户公开字段与角色。非成员 MUST NOT 成功列出（与空间详情一致，不泄露存在性时用 404）。（PRD F-SPC-02）

#### Scenario: Member lists members

- **WHEN** 空间成员请求成员列表
- **THEN** 系统返回该空间所有成员及其角色与公开用户信息

#### Scenario: Non-member list forbidden

- **WHEN** 非该空间成员请求成员列表
- **THEN** 系统拒绝（404）

### Requirement: Add member by registered email

系统 MUST 允许空间 `admin` 通过已注册且已验证用户的邮箱添加成员，并指定角色为 `admin`、`editor` 或 `viewer`。邮箱对应用户不存在或未验证时 MUST 拒绝。已是成员时 MUST 拒绝重复添加（冲突）。非 admin MUST NOT 添加成功。（PRD F-SPC-02）

#### Scenario: Admin adds existing user

- **WHEN** admin 提交存在且已验证用户的邮箱与合法角色
- **THEN** 系统创建成员关系并返回该成员信息

#### Scenario: Unknown or unverified email rejected

- **WHEN** admin 提交不存在或未验证邮箱
- **THEN** 系统拒绝添加

#### Scenario: Duplicate membership rejected

- **WHEN** admin 添加已是该空间成员的用户
- **THEN** 系统返回冲突错误

#### Scenario: Non-admin cannot add

- **WHEN** editor 或 viewer 请求添加成员
- **THEN** 系统拒绝

### Requirement: Change member role

系统 MUST 允许空间 `admin` 更改既有成员角色。MUST NOT 将空间的最后一个 `admin` 降级为非 admin。非 admin MUST NOT 改角色成功。（PRD F-SPC-02）

#### Scenario: Admin changes role

- **WHEN** admin 将某成员角色改为另一合法角色且不违反「至少一名 admin」
- **THEN** 系统更新并返回最新成员信息

#### Scenario: Last admin cannot be demoted

- **WHEN** admin 试图将唯一的 admin 成员改为 editor 或 viewer
- **THEN** 系统拒绝更改

#### Scenario: Non-admin cannot change role

- **WHEN** 非 admin 请求更改角色
- **THEN** 系统拒绝

### Requirement: Remove member or leave space

系统 MUST 允许空间 `admin` 移除其他成员；MUST 允许成员自行退出。MUST NOT 移除或退出导致空间没有 admin。非 admin MUST NOT 移除他人。（PRD F-SPC-02）

#### Scenario: Admin removes member

- **WHEN** admin 移除一名非「唯一 admin」的成员
- **THEN** 该成员关系被删除

#### Scenario: Member leaves

- **WHEN** 非唯一 admin 的成员请求退出
- **THEN** 其成员关系被删除

#### Scenario: Last admin cannot leave or be removed

- **WHEN** 请求移除或退出会使空间失去全部 admin
- **THEN** 系统拒绝该操作
