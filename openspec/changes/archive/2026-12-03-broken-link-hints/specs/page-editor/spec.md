# Spec Delta
## MODIFIED Requirements
### Requirement: Insert and navigate page links
系统 MUST 在工作区正文中支持同空间页面链接：对 `editor`/`admin`，MUST 能通过 `[[` 触发（或等价选择器）从本空间页面列表选择目标并插入结构化链接节点；节点 MUST 携带稳定的目标页面标识（如 `pageId`）与展示文案。点击链接 MUST 在工作区内打开目标页（更新选中页/URL）。`viewer` MUST 能阅读并点击跳转，但 MUST NOT 获得插入入口。普通外链 MUST 与页面链接可区分，外链行为保持既有约定。插入后的文档变更 MUST 进入现有自动保存路径。目标不在当前空间有效页面列表中（已软删或不存在）的链接 MUST 以断链样式展示，见「Broken page link hints」。（PRD F-EDT-05、F-LNK-03）
#### Scenario: Editor inserts page link via wiki-style trigger
- **WHEN** editor/admin 在可编辑正文输入 `[[`（或打开等价选择器）并选择同空间某一页面
- **THEN** 光标处插入页面链接；`contentJson` 含目标页面标识；随后自动保存可将其持久化
#### Scenario: Click opens target in workspace
- **WHEN** 成员点击正文中的页面链接且目标仍可读
- **THEN** 工作区切换到该页面（侧栏选中与 URL 一致），不整页离开应用
#### Scenario: Viewer can follow but not insert
- **WHEN** viewer 打开含页面链接的文档
- **THEN** 链接可展示并可点击跳转；无 `[[`/选择器等插入入口
#### Scenario: Missing target renders as broken link chip
- **WHEN** 文档中存在指向已不可用页面的链接节点
- **THEN** 仍展示原标题文案，但使用断链样式（见「Broken page link hints」）
## ADDED Requirements
### Requirement: Broken page link hints
当 `pageLink` 的目标页面不在当前空间有效（未软删）页面列表中时，系统 MUST 将该芯片显示为与正常链接明显不同的断链样式（如删除线、弱化颜色、警示图标），并 MUST 提供可访问的提示文案「目标页面已删除」（如 `title` / `aria-label`）。点击断链芯片 MUST NOT 切换页面，MUST 以 toast 提示。断链节点 MUST 原样保留在 `contentJson` 中，不得被自动删除或改写。页面列表变化时，已打开文档中芯片的断链状态 MUST 随之更新。链接到当前页自身的芯片 MUST NOT 被判为断链。编辑、只读、移动轻编辑行为一致。（PRD F-LNK-03）
#### Scenario: Deleted target shows broken style
- **WHEN** 页面 A 正文链接到页面 B，且 B 已被软删，成员打开 A
- **THEN** 指向 B 的芯片显示断链样式，悬停可见「目标页面已删除」
#### Scenario: Click on broken link does not navigate
- **WHEN** 成员点击断链芯片
- **THEN** 当前页不变，出现 toast 提示目标页面已删除
#### Scenario: State updates when page list changes
- **WHEN** A 已打开且链接到 B，随后 B 被删除且工作区页面列表刷新
- **THEN** A 中指向 B 的芯片无需重开页面即变为断链样式
#### Scenario: Broken node is preserved
- **WHEN** 含断链的页面被编辑并自动保存
- **THEN** 断链节点仍存在于保存后的 `contentJson`（除非作者手动删除）
#### Scenario: Valid links unaffected
- **WHEN** 链接目标为当前空间未删页面（含当前页自身）
- **THEN** 芯片为正常样式，点击行为不变
