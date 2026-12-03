# Spec Delta
## ADDED Requirements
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
