# page-versions Specification

## Purpose

在页面保存或发布时持久化整页 Tiptap JSON 内容快照，为后续版本列表、只读预览与回滚提供数据基础。（PRD F-VER-01）

## Requirements

### Requirement: Snapshot on content save

当 `editor|admin` 成功更新页面且请求包含 `contentJson` 时，系统 MUST 在同一成功路径中写入版本快照，至少包含当时的 `title`、`contentJson`、操作者 `createdById` 与时间。快照 MUST 为整页 JSON 副本，MUST NOT 仅存 diff。快照与页面更新 MUST 在同一事务中。若该页最新一条版本是同一操作者在 10 分钟内创建的编辑快照（非发布、非回滚），系统 MUST 更新这条快照的 `title`、`contentJson` 与 `updatedAt`，而不是新增；否则 MUST 新增一条编辑快照。10 分钟从该快照的创建时间起算，不随后续合并延长。（PRD F-VER-01、F-VER-05）

#### Scenario: Content patch creates version

- **WHEN** editor PATCH 页面并提交新的 `contentJson`，且该页没有可合并的快照
- **THEN** 存在一条新的版本，其 `contentJson`/`title` 与保存后页面一致，`createdById` 为该 editor

#### Scenario: Title-only patch does not require version

- **WHEN** editor 仅 PATCH `title`（不含 `contentJson`）
- **THEN** 系统可不创建版本行（除非同时满足发布快照规则）

#### Scenario: Saves within the window are merged

- **WHEN** 同一 editor 在 10 分钟内连续两次保存正文
- **THEN** 版本数只增加 1，该版本内容为第二次保存的内容，`updatedAt` 为第二次保存时间

#### Scenario: Window does not slide

- **WHEN** 同一 editor 的编辑快照创建已超过 10 分钟，其间一直有合并保存
- **THEN** 下一次保存新增一条版本

#### Scenario: Another editor starts a new version

- **WHEN** editor A 保存后，editor B 在 10 分钟内保存同一页
- **THEN** 新增一条属于 B 的版本，A 的版本不变

#### Scenario: Publish and restore snapshots are never merged into

- **WHEN** 最新版本是发布或回滚产生的快照，随后同一用户在 10 分钟内保存正文
- **THEN** 新增一条编辑快照，发布或回滚快照内容不变

### Requirement: Snapshot on publish

当页面状态从非 `published` 变为 `published` 时，系统 MUST 新增一条发布快照（即使用户未同时提交 `contentJson`），以捕获发布时刻内容。发布快照 MUST NOT 合并进已有快照，也 MUST NOT 被后续编辑合并。（PRD F-VER-01）

#### Scenario: Publish creates version

- **WHEN** editor 将 `draft` 页 PATCH 为 `status=published`
- **THEN** 新增一条版本快照对应当前标题与正文

#### Scenario: Publish right after edits still adds a version

- **WHEN** editor 刚保存正文（产生编辑快照）后立即发布
- **THEN** 新增一条发布快照，编辑快照保留

### Requirement: List page versions

空间成员 MUST 能按时间倒序列出某页的版本快照摘要：至少含版本 id、`createdAt`、`updatedAt`（该版本内容最后写入时间）、操作者展示名（或等价）、标题快照；可不返回完整 `contentJson`。列表 MUST 最多返回 50 条，与保留数一致。未登录 MUST 401；非空间成员 MUST 失败（404 防枚举，与页面读约定一致）。无版本时 MUST 返回空列表。（PRD F-VER-02）

#### Scenario: Member lists newest first

- **WHEN** 页面有多条版本且成员请求列表
- **THEN** 按 `createdAt` 降序返回摘要项，含操作者信息与 `updatedAt`

#### Scenario: Outsider cannot list

- **WHEN** 非成员请求该页版本列表
- **THEN** 请求失败且不泄露版本内容

#### Scenario: Empty list

- **WHEN** 页面尚无版本行
- **THEN** 返回空数组（200）

### Requirement: Read-only version preview

空间成员 MUST 能按版本 id 获取单条快照详情（含当时 `title` 与完整 `contentJson`）以便只读预览。版本不属于该页或不存在 MUST 404。Web MUST 在版本面板提供预览入口；预览为只读，MUST NOT 在本能力内写回正文。加载失败 MUST toast。（PRD F-VER-03）

#### Scenario: Member previews version

- **WHEN** 成员打开某版本预览
- **THEN** 可见该快照标题与正文内容（只读）

#### Scenario: Wrong page or missing version

- **WHEN** versionId 不存在或不属于该 pageId
- **THEN** 返回 404

### Requirement: Versions panel UI

桌面 RightRail「版本」与移动 Sheet「版本」MUST 展示当前选中页的真实版本列表（时间、操作者、摘要/标题）；无选中页或空列表 MUST 有 muted 提示。点击一项 MUST 打开只读预览。失败 toast，禁止正文红字错误段。（PRD F-VER-02/03、UI_LAYOUT）

#### Scenario: Open versions tab shows list

- **WHEN** 用户在工作区选中有版本的页面并打开版本 Tab
- **THEN** 看到按时间倒序的版本条目

#### Scenario: Preview from list

- **WHEN** 用户点击列表中的某一版本
- **THEN** 打开只读预览且不可编辑保存该历史正文

### Requirement: Restore page from version

`editor|admin` MUST 能将某页恢复为指定历史版本的 `title` 与 `contentJson`。回滚 MUST 在同一次成功路径中：

1. 保留回滚前当前页面内容为一条新的 `page_versions`（避免静默丢失 tip）；
2. 将页面更新为该历史快照内容；
3. 再写入一条表示回滚后状态的新 `page_versions`（操作者为当前用户）。

既有历史行 MUST NOT 被修改或删除。version 不属于该页或不存在 MUST 404。未登录 MUST 401；viewer 或非成员 MUST 失败（非成员 404 防枚举；viewer 403 或与项目写权限约定一致）。回滚成功后 MUST 同步出链与搜索文本（与 content 更新路径一致）。（PRD F-VER-04）

#### Scenario: Editor restores and gets new versions

- **WHEN** editor 对某历史 version 执行 restore
- **THEN** 页面标题与正文等于该快照；`page_versions` 新增至少含回滚后状态的记录；原历史行仍在且内容不变

#### Scenario: Pre-restore tip is preserved

- **WHEN** 回滚成功
- **THEN** 存在一条在更新前捕获的当前 tip 快照（或等价可证明 tip 未被静默丢弃的新版本行）

#### Scenario: Viewer cannot restore

- **WHEN** viewer 调用 restore
- **THEN** 请求失败且页面内容不变

#### Scenario: Wrong version

- **WHEN** versionId 不存在或不属于该 pageId
- **THEN** 返回 404，页面不变

### Requirement: Restore confirmation UI

Web 版本预览（或列表）MUST 为可编辑角色提供回滚入口；执行前 MUST 使用 `ConfirmDialog`（禁止 `window.confirm`）。确认后失败 MUST 关弹窗 + `toast.error`；成功 MUST `toast.success` 并刷新当前页正文与版本列表。viewer MUST NOT 看到可执行的回滚主按钮（或禁用且无假成功）。（PRD F-VER-04、WEB_UI）

#### Scenario: Confirm then restore

- **WHEN** editor 在预览中确认回滚
- **THEN** 页面显示历史内容，版本列表出现新条目，并有成功 toast

#### Scenario: Cancel leaves page unchanged

- **WHEN** 用户在 ConfirmDialog 取消
- **THEN** 不调用 restore，正文与版本列表不变

### Requirement: Version authors carry avatars

版本列表与版本详情的 `createdBy` MUST 含 `avatarUrl`（规则同用户 `avatarUrl`；作者账号不存在时为 `null`）。版本面板 MUST 在每条版本的操作者名旁显示头像，无头像或加载失败时显示昵称首字母。（PRD F-ACC-02）

#### Scenario: Version list shows author avatar

- **WHEN** 有头像的用户保存过页面，成员打开该页版本面板
- **THEN** 对应版本的 `createdBy.avatarUrl` 为其头像地址，面板显示头像

#### Scenario: Unknown author

- **WHEN** 版本的操作者无法查到
- **THEN** `createdBy.avatarUrl` 为 `null`，面板显示首字母

### Requirement: Version retention

每次为某页**新增**版本后，系统 MUST 在同一事务中只保留该页按 `createdAt` 降序（同时间按 id）最近的 50 个版本，删除其余版本。合并更新已有版本 MUST NOT 触发删除。回滚新增的两个版本都写入后 MUST 只执行一次截断。系统 MUST 提供存量清理命令：默认只报告将删除的数量，显式确认参数下才删除。（PRD F-VER-05）

#### Scenario: Oldest beyond 50 removed

- **WHEN** 某页已有 50 个版本，又新增一个
- **THEN** 该页仍为 50 个版本，最早的一个被删除，其他页面不受影响

#### Scenario: Merge does not prune

- **WHEN** 某页已有 50 个版本，最新一条可合并，用户再次保存
- **THEN** 版本数仍为 50，没有版本被删除

#### Scenario: Prune command dry-run

- **WHEN** 运维不带确认参数运行清理命令
- **THEN** 输出超限页面与将删除数量，数据库不变

#### Scenario: Prune command apply

- **WHEN** 运维带确认参数运行清理命令
- **THEN** 每个页面只剩最近 50 个版本
