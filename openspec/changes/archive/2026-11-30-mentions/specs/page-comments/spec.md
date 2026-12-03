# Spec Delta: page-comments

## MODIFIED Requirements

### Requirement: Create comment and reply

系统 MUST 允许空间成员对未软删页发表根评论，以及对同页已有评论发表回复（`parentId` 指向同页评论）。正文 MUST 非空（合理长度上限）。作者 MUST 为当前用户。`viewer` MUST 可写评论（协作默认）。创建成功后列表 MUST 能看到新评论。非法 `parentId`（跨页/不存在）MUST 失败（400）。创建请求 MAY 附带结构化 `mentionedUserIds`；合法 mention 的持久化与返回见 `mentions` 能力。（PRD F-CMT-01、F-MEN-01）

#### Scenario: Post root comment

- **WHEN** 成员对某页提交非空正文且无 parentId
- **THEN** 创建根评论，作者为当前用户

#### Scenario: Post reply

- **WHEN** 成员对同页某评论以 parentId 回复
- **THEN** 创建回复并出现在该父评论的回复列表中

#### Scenario: Invalid parent rejected

- **WHEN** parentId 指向其它页或不存在的评论
- **THEN** 请求失败且不创建评论

### Requirement: List page comments as threads

系统 MUST 允许空间成员列出某未软删页面的评论：以根评论为主、按时间升序；每条根评论可含按时间排序的直接回复。响应 MUST 含作者公开信息（至少 displayName）、`body`、`createdAt`、`id`、`parentId`，以及该评论的结构化 mentions（若有）。非成员或不存在/已删页 MUST 拒绝（建议 404）。`viewer` MUST 可读。（PRD F-CMT-02、F-MEN-01）

#### Scenario: Member lists threads

- **WHEN** 空间成员请求某页评论且存在根评论与回复
- **THEN** 返回线程结构；回复挂在对应父评论下

#### Scenario: Non-member denied

- **WHEN** 非成员请求评论列表
- **THEN** 系统拒绝（404）
