# mention-comment-notify Specification

## Purpose

在评论 @、评论回复与正文 @ 发生时，经通知中心写入站内通知事件，供用户列表与深链使用。（PRD F-MEN-02、F-NTF-E01/E02）

## Requirements

### Requirement: Notify on comment mentions

当评论创建成功且存在合法结构化 mentions 时，系统 MUST 对每位被提及用户（不含作者）通过通知中心写入一条未读 `type=mention` 通知；payload MUST 含 `spaceId`、`pageId`、`commentId`。MUST NOT 在评论模块内直接插入 `notifications` 表绕过中心入口。MUST NOT 因此发送邮件或 Push。（PRD F-MEN-02、F-NTF-E01）

#### Scenario: Mentioned member gets in-app notice

- **WHEN** 用户 A 发表评论并结构化 @ 同空间成员 B（B≠A）
- **THEN** B 的通知列表出现一条未读 `mention`，payload 可深链到该页/评论

#### Scenario: Author not notified of self-mention

- **WHEN** mentionedUserIds 仅含作者或已被服务端过滤为空
- **THEN** 不因本次评论产生 mention 通知

### Requirement: Notify on comment reply

当成功创建带 `parentId` 的回复且父评论作者不是当前用户时，系统 MUST 向父评论作者写入一条未读 `type=comment_reply` 通知；payload MUST 含 `spaceId`、`pageId`、`commentId`（回复 id）。MUST NOT 向自己发回复通知。MUST NOT 直发邮件。（PRD F-MEN-02、F-NTF-E02）

#### Scenario: Parent author notified

- **WHEN** 用户 B 回复用户 A 的根评论（A≠B）
- **THEN** A 收到未读 `comment_reply`

#### Scenario: Self-reply skipped

- **WHEN** 用户对自己的根评论回复
- **THEN** 不产生 `comment_reply` 通知

### Requirement: Notify on body user mentions

当页面正文保存成功且 contentJson 含指向同空间其他成员的 `userMention` 时，系统 MUST 对被提及用户写入 `type=mention` 通知（可去重同一次保存内重复节点）；payload MUST 含 `spaceId`、`pageId`。viewer 无法保存故不会触发。MUST NOT 直发邮件。（PRD F-MEN-02、F-NTF-E01）

#### Scenario: Save with new body mention

- **WHEN** editor 保存含 @成员 B 的 contentJson 且 B≠作者
- **THEN** B 收到未读 `mention` 通知

### Requirement: Notification failure isolation

评论创建或页面保存的主事务 MUST NOT 因单条通知写入失败而整体回滚；系统 SHOULD 记录错误并尽量继续其余接收者。（可靠性）

#### Scenario: One notify fails others proceed

- **WHEN** 一次评论 @ 多名用户且某一接收者写入失败
- **THEN** 评论仍已创建；其它可写入的接收者仍可收到通知

### Requirement: Notify page creator and last editor on new thread

成员对页面发表**根评论**后，系统 MUST 向该页面的创建人与最后修改人（去重）各创建一条站内通知，类型 `page_commented`，标题含评论人昵称与页面标题，正文为评论摘要，payload 含 `spaceId`、`pageId`、`commentId`。系统 MUST NOT 通知：评论人自己；本条评论中已收到 `mention` 通知的用户；当前已不是该空间成员的用户。回复 MUST NOT 触发此通知。`page_commented` MUST NOT 发送邮件。通知失败 MUST NOT 使评论发表失败（同「Notification failure isolation」）。（PRD F-NTF-E03）

#### Scenario: Creator and last editor notified

- **WHEN** 页面由 A 创建、最后由 B 修改，C 发表一条根评论
- **THEN** A 与 B 各收到一条 `page_commented`，深链指向该页

#### Scenario: Same person is creator and last editor

- **WHEN** 页面创建人与最后修改人都是 A，C 发表根评论
- **THEN** A 只收到一条 `page_commented`

#### Scenario: Commenter is the page author

- **WHEN** A 在自己创建且最后修改的页面上发表根评论
- **THEN** 不产生 `page_commented`

#### Scenario: Mentioned owner gets only the mention

- **WHEN** C 发表根评论并 @ 了页面创建人 A
- **THEN** A 只收到 `mention`，不再收到 `page_commented`

#### Scenario: Reply does not notify page owners

- **WHEN** C 回复页面上的某条评论
- **THEN** 页面创建人与最后修改人不因此收到 `page_commented`

#### Scenario: Former member not notified

- **WHEN** 页面创建人 A 已被移出空间，C 发表根评论
- **THEN** A 不收到通知

#### Scenario: No email

- **WHEN** `page_commented` 通知已创建，且接收人邮箱已验证、邮件开关开启
- **THEN** 不为该通知入队邮件
