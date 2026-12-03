# Spec Delta: mentions

## MODIFIED Requirements

### Requirement: Structured mentions on comments

系统 MUST 允许在发表评论/回复时附带被提及用户标识列表；仅同空间成员可作为合法目标。持久化 MUST 使随后读取评论时能得到结构化 mention（至少 userId 与展示名）。纯文本 `@名字` 而无结构化 id MUST NOT 视为合法 mention（可忽略）。合法 mention 的通知扇出见 `mention-comment-notify` 能力（经通知中心，不直调邮件 SDK）。（PRD F-MEN-01、F-MEN-02）

#### Scenario: Comment with mentions stored

- **WHEN** 成员发表评论并附带同空间成员的 mentionedUserIds
- **THEN** 列表/详情中该评论返回对应 mention 摘要

#### Scenario: Non-member mention rejected or skipped

- **WHEN** mentionedUserIds 含非本空间成员
- **THEN** 系统拒绝请求或忽略非法 id（实现选定并在 TECH 写明）；不得写入非法目标
