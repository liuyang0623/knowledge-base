# mentions Specification

## Purpose

在评论与正文中支持结构化 @用户（可解析的 userId），供展示与后续通知使用。（PRD F-MEN-01）

## Requirements

### Requirement: Structured mentions on comments

系统 MUST 允许在发表评论/回复时附带被提及用户标识列表；仅同空间成员可作为合法目标。持久化 MUST 使随后读取评论时能得到结构化 mention（至少 userId 与展示名）。纯文本 `@名字` 而无结构化 id MUST NOT 视为合法 mention（可忽略）。合法 mention 的通知扇出见 `mention-comment-notify` 能力（经通知中心，不直调邮件 SDK）。（PRD F-MEN-01、F-MEN-02）

#### Scenario: Comment with mentions stored

- **WHEN** 成员发表评论并附带同空间成员的 mentionedUserIds
- **THEN** 列表/详情中该评论返回对应 mention 摘要

#### Scenario: Non-member mention rejected or skipped

- **WHEN** mentionedUserIds 含非本空间成员
- **THEN** 系统拒绝请求或忽略非法 id（实现选定并在 TECH 写明）；不得写入非法目标

### Requirement: Mentions in page body editor

编辑器 MUST 支持插入结构化用户提及节点（含 userId 与展示标签），并随 `contentJson` 保存与再打开。成员 MUST 能通过 `@`（或约定触发）从空间成员列表选择目标。viewer 只读模式下 MUST NOT 新插 mention。（PRD F-MEN-01、F-EDT-07）

#### Scenario: Insert and persist body mention

- **WHEN** editor 插入指向同空间成员的 mention 并保存成功
- **THEN** 再次打开该页 contentJson 仍含该 mention 节点

### Requirement: Comment composer mention picker

工作区评论面板 MUST 提供从空间成员中选择 @ 目标的方式，并将所选用户纳入发表请求的结构化字段。失败反馈用 toast。（PRD F-MEN-01）

#### Scenario: Pick member when composing

- **WHEN** 用户在评论输入中选择某成员作为 @
- **THEN** 发表成功后该评论的 mentions 含该用户
