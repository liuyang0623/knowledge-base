# Spec Delta

## ADDED Requirements

### Requirement: Insert and navigate page links

系统 MUST 在工作区正文中支持同空间页面链接：对 `editor`/`admin`，MUST 能通过 `[[` 触发（或等价选择器）从本空间页面列表选择目标并插入结构化链接节点；节点 MUST 携带稳定的目标页面标识（如 `pageId`）与展示文案。点击链接 MUST 在工作区内打开目标页（更新选中页/URL）。`viewer` MUST 能阅读并点击跳转，但 MUST NOT 获得插入入口。普通外链 MUST 与页面链接可区分，外链行为保持既有约定。插入后的文档变更 MUST 进入现有自动保存路径。（PRD F-EDT-05）

#### Scenario: Editor inserts page link via wiki-style trigger

- **WHEN** editor/admin 在可编辑正文输入 `[[`（或打开等价选择器）并选择同空间某一页面
- **THEN** 光标处插入页面链接；`contentJson` 含目标页面标识；随后自动保存可将其持久化

#### Scenario: Click opens target in workspace

- **WHEN** 成员点击正文中的页面链接且目标仍可读
- **THEN** 工作区切换到该页面（侧栏选中与 URL 一致），不整页离开应用

#### Scenario: Viewer can follow but not insert

- **WHEN** viewer 打开含页面链接的文档
- **THEN** 链接可展示并可点击跳转；无 `[[`/选择器等插入入口

#### Scenario: Missing target still renders as link chip

- **WHEN** 文档中存在指向已不可用页面的链接节点
- **THEN** 仍以链接样式展示（可用标题或占位文案）；本变更不要求完整断链治理（见 T-53）
