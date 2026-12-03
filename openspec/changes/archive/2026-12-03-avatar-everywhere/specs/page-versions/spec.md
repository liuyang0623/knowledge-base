# Spec Delta
## ADDED Requirements
### Requirement: Version authors carry avatars
版本列表与版本详情的 `createdBy` MUST 含 `avatarUrl`（规则同用户 `avatarUrl`；作者账号不存在时为 `null`）。版本面板 MUST 在每条版本的操作者名旁显示头像，无头像或加载失败时显示昵称首字母。（PRD F-ACC-02）
#### Scenario: Version list shows author avatar
- **WHEN** 有头像的用户保存过页面，成员打开该页版本面板
- **THEN** 对应版本的 `createdBy.avatarUrl` 为其头像地址，面板显示头像
#### Scenario: Unknown author
- **WHEN** 版本的操作者无法查到
- **THEN** `createdBy.avatarUrl` 为 `null`，面板显示首字母
