# Spec Delta: page-versions

## Purpose

在页面保存/发布时持久化整页内容快照，支撑后续版本列表、预览与回滚。（PRD F-VER-01）

## ADDED Requirements

### Requirement: Snapshot on content save

当 `editor|admin` 成功更新页面且请求包含 `contentJson` 时，系统 MUST 在同一成功路径中写入一条 `page_versions` 记录，至少包含当时的 `title`、`contentJson`、操作者 `createdById` 与时间。快照 MUST 为整页 JSON 副本，MUST NOT 仅存 diff。写入失败策略：实现选定「与页面更新同事务失败则整单失败」或「尽力写入并打日志」——MUST 在 TECH 写明；推荐与页面更新同事务以保证一致性。（PRD F-VER-01）

#### Scenario: Content patch creates version

- **WHEN** editor PATCH 页面并提交新的 `contentJson`
- **THEN** 存在一条新的 `page_versions` 行，其 `contentJson`/`title` 与保存后页面一致，`createdById` 为该 editor

#### Scenario: Title-only patch does not require version

- **WHEN** editor 仅 PATCH `title`（不含 `contentJson`）
- **THEN** 系统可不创建版本行（除非同时满足发布快照规则）

### Requirement: Snapshot on publish

当页面状态从非 `published` 变为 `published` 时，系统 MUST 写入一条版本快照（即使用户未同时提交 `contentJson`），以捕获发布时刻内容。（PRD F-VER-01）

#### Scenario: Publish creates version

- **WHEN** editor 将 `draft` 页 PATCH 为 `status=published`
- **THEN** 新增一条版本快照对应当前标题与正文
