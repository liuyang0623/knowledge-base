# Spec Delta: authz-tests

## Purpose

以可重复的 integration 测试固定水平越权边界：非成员/跨用户不得读写他人空间与仅属主的资源。（PRD NF-03）

## ADDED Requirements

### Requirement: Cross-space page isolation

非空间成员 MUST NOT 成功读取或修改该空间页面（列表/详情/创建/更新/删除）。失败响应 MUST 与现有 API 约定一致（通常 404 防枚举，写操作 403/404）。（PRD NF-03）

#### Scenario: Outsider cannot get page

- **WHEN** 用户 B 不是空间 S 成员却请求 S 内页面详情
- **THEN** 请求失败且不返回页面正文

#### Scenario: Outsider cannot patch page

- **WHEN** 用户 B 尝试 PATCH S 内页面
- **THEN** 请求失败且页面内容不变

### Requirement: Cross-user notification isolation

已登录用户 MUST NOT 列出或标记他人通知为已读。（PRD NF-03、F-NTF-01）

#### Scenario: Cannot mark others notification read

- **WHEN** 用户 A 对属于用户 B 的通知 id 调用已读
- **THEN** 请求失败（404/403），B 的通知仍未读

### Requirement: Suite is runnable in CI/local

项目 MUST 提供可在本地与 CI（有 DATABASE_URL 时）运行的越权 integration 套件入口，覆盖至少 spaces/pages/comments/notifications 中已落地的否定路径。（PRD NF-03）

#### Scenario: Suite executes

- **WHEN** 开发者运行 API integration 测试且数据库可用
- **THEN** 越权相关用例执行并通过（或明确 skip 仅当无 DB）
