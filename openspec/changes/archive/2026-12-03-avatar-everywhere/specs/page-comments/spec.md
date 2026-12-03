# Spec Delta
## ADDED Requirements
### Requirement: Comment authors carry avatars
评论列表、发表评论及解决/重新打开接口返回的每条评论（根评论与回复）的 `author` MUST 含 `avatarUrl`，取值规则与当前用户的 `avatarUrl` 一致（自定义头像 → GitHub 头像 → `null`）。工作区评论面板 MUST 在每条根评论与回复的作者名旁显示头像；无头像或图片加载失败时 MUST 显示昵称首字母。评论输入框的 @ 候选列表 MUST 显示候选成员头像。（PRD F-ACC-02）
#### Scenario: Author with custom avatar
- **WHEN** 设置了自定义头像的用户发表评论，其他成员打开评论面板
- **THEN** 该评论作者字段 `avatarUrl` 为其头像地址，面板显示其头像
#### Scenario: Author without avatar
- **WHEN** 无任何头像的用户回复评论
- **THEN** 回复的 `author.avatarUrl` 为 `null`，面板显示其昵称首字母
#### Scenario: Avatar change reflected
- **WHEN** 作者更换头像后成员重新加载评论
- **THEN** 该作者所有评论的 `avatarUrl` 都是新地址
