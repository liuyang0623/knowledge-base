# Spec Delta
## ADDED Requirements
### Requirement: Avatars in member list and mention pickers
空间成员管理页的成员列表 MUST 在每位成员旁显示头像。正文编辑器的 `@` 候选列表 MUST 显示候选成员头像。两处在无头像或图片加载失败时 MUST 显示昵称首字母，且 MUST NOT 影响列表的选择与键盘操作。（PRD F-ACC-02）
#### Scenario: Member list
- **WHEN** admin 打开成员管理页
- **THEN** 每位成员前显示头像或首字母
#### Scenario: Editor mention picker
- **WHEN** 编辑者在正文输入 `@`
- **THEN** 候选列表每项显示头像或首字母，上下键与回车选择照常工作
#### Scenario: Broken image falls back
- **WHEN** 某成员的头像地址加载失败（如头像刚被移除）
- **THEN** 该处显示首字母而不是破图
