# Spec Delta: page-links

## ADDED Requirements

### Requirement: List inbound page links (backlinks)

系统 MUST 允许空间成员查询指定未软删页面的反向链接：返回所有 `page_links.to_page_id = 该页` 且来源页未软删、属于同一空间的来源页摘要（至少含 `id`、`title`；可含 `updatedAt`）。列表 MUST 稳定排序（建议按标题或 `updatedAt` 约定并在 API/文档写明）。非成员或不存在/已软删目标页 MUST 拒绝（与现有页面读权限一致，建议 404）。`viewer` MUST 可读入链。（PRD F-LNK-02）

#### Scenario: Member lists backlinks

- **WHEN** 空间成员请求某未删除页的反向链接，且存在来自同空间未删页的出链边
- **THEN** 返回这些来源页摘要；不含已软删来源

#### Scenario: Empty backlinks

- **WHEN** 成员请求一页的反向链接且尚无入链
- **THEN** 返回空列表（成功），不视为错误

#### Scenario: Non-member cannot list

- **WHEN** 非成员请求反向链接
- **THEN** 系统拒绝（404，与页面读一致）

### Requirement: Backlinks panel in workspace UI

系统 MUST 在桌面 RightRail「链接」Tab 与移动详情底栏 Sheet「链接」中，对当前选中页展示反向链接列表（来自上述 API）。点击一项 MUST 在工作区内打开该来源页（`selectPage` / 等价）。无入链时 MUST 显示明确空态文案。加载失败 MUST 用 toast（或等价），MUST NOT 在面板正文插红色错误段落。Demo/无工作区上下文时可用占位，但 live 工作区 MUST 用真数据。（PRD F-LNK-02、UI_LAYOUT）

#### Scenario: Desktop rail shows backlinks

- **WHEN** editor/viewer 在桌面工作区打开一页且 RightRail「链接」可见
- **THEN** 面板列出该页当前入链标题；点击一项切换到该来源页

#### Scenario: Mobile sheet shows backlinks

- **WHEN** 成员在移动工作区打开页面详情并打开「链接」Sheet
- **THEN** 展示与桌面同源的入链列表与跳转行为

#### Scenario: Empty state

- **WHEN** 当前页没有入链
- **THEN** 面板显示空态说明（非假数据占位标题）
