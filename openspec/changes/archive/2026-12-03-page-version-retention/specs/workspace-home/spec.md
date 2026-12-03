# Spec Delta
## MODIFIED Requirements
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
