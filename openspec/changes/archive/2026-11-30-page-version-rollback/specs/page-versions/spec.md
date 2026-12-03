# Spec Delta: page-versions

## ADDED Requirements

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
