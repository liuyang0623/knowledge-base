# workspace-home Specification

## Purpose

登录后的工作区首页：聚合我最近编辑的页面、参与评论的页面、未读通知与空间入口（PRD §6，MVP 简化）。

## Requirements

### Requirement: Home feed API

系统 MUST 提供 `GET /home`，返回当前用户的 `recentPages` 与 `commentedPages` 两组页面（各最多 10 条，每项含 `id`、`title`、`spaceId`、`spaceName`、`at`）。两组都 MUST 只包含：当前用户仍是成员的空间、空间未归档、页面未软删。未登录 MUST 返回 401。

#### Scenario: Unauthenticated

- **WHEN** 未登录请求 `GET /home`
- **THEN** 返回 401

#### Scenario: Pages from left space are excluded

- **WHEN** 用户在空间 S 编辑并评论过页面，随后被移出 S
- **THEN** `GET /home` 两组结果都不含 S 的页面

#### Scenario: Archived space and deleted page excluded

- **WHEN** 页面所在空间已归档，或页面已软删
- **THEN** 该页不出现在任一组中

### Requirement: Recent edits reflect my own activity

`recentPages` MUST 按「我对该页的最近一次活动时间」倒序，活动包括：我写入的版本快照（取该快照内容最后写入时间 `updatedAt`，以覆盖同一会话内被合并的保存）、我创建页面、我是最后更新人时的页面更新时间。别人对页面的修改 MUST NOT 让页面进入我的列表，但我编辑过的页面在别人之后修改时 MUST 仍保留在我的列表中。

#### Scenario: Created page appears

- **WHEN** 用户新建一个页面（尚未写正文）
- **THEN** 该页出现在其 `recentPages` 中

#### Scenario: Others' edits do not add pages

- **WHEN** 用户 B 编辑了用户 A 从未动过的页面
- **THEN** 该页不出现在 A 的 `recentPages` 中

#### Scenario: My edit survives a later edit by someone else

- **WHEN** A 保存过页面正文，之后 B 又保存了该页
- **THEN** 该页仍在 A 的 `recentPages` 中，`at` 为 A 自己最近一次活动时间

#### Scenario: Merged saves use the latest save time

- **WHEN** A 在 10 分钟内连续保存同一页两次（合并为一个版本），之后 B 保存了该页
- **THEN** A 的 `recentPages` 中该页的 `at` 为 A 第二次保存的时间

### Requirement: Commented pages

`commentedPages` MUST 包含当前用户发表过评论或回复的页面，按用户在该页最近一次评论时间倒序，同一页只出现一次。

#### Scenario: Reply counts as participation

- **WHEN** 用户只在某页回复过别人的评论
- **THEN** 该页出现在 `commentedPages` 中

#### Scenario: Mention without comment does not count

- **WHEN** 用户只被 @ 但未在该页发言
- **THEN** 该页不出现在 `commentedPages` 中

### Requirement: Workspace home page

Web `/` MUST 展示首页，包含「最近编辑」「我参与评论的」「未读通知」「我的空间」与「通知设置」入口；MUST NOT 再重定向到 `/spaces`。页面项 MUST 显示标题与所属空间名，点击进入 `/spaces/{spaceId}?page={id}`。未读通知模块 MUST 显示未读数与最近未读项（最多 5 条），点击 MUST 标为已读并跳转到通知深链，行为与顶栏通知菜单一致。每个模块为空时 MUST 显示空态文案；加载失败 MUST 用 toast。未登录访问 MUST 跳转登录并在登录后回到 `/`。工作区顶栏品牌「Knowledge」MUST 链接回 `/`；移动列表页头 MUST 提供回到 `/` 的入口（面包屑「首页」）。

#### Scenario: Home shows modules

- **WHEN** 已登录用户打开 `/`
- **THEN** 看到上述各模块，不被重定向到 `/spaces`

#### Scenario: Open recent page

- **WHEN** 用户点击「最近编辑」中的一项
- **THEN** 进入对应空间工作区并选中该页

#### Scenario: Unread notification click

- **WHEN** 用户点击首页未读通知中的一项
- **THEN** 该通知标为已读，并跳转到其深链

#### Scenario: New user empty states

- **WHEN** 新用户没有任何编辑、评论、通知和空间
- **THEN** 各模块显示空态，「我的空间」提供去 `/spaces` 创建空间的入口

#### Scenario: Back to home from workspace

- **WHEN** 用户在空间工作区点击顶栏「Knowledge」
- **THEN** 回到 `/` 首页

#### Scenario: Back to home on mobile

- **WHEN** 用户在移动工作区列表页点击面包屑「首页」
- **THEN** 回到 `/` 首页
