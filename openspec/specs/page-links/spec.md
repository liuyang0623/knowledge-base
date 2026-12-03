# page-links Specification

## Purpose

解析并持久化页面出链，提供反向链接查询与工作区展示，为断链治理提供数据基础。（PRD F-LNK-01/02）

## Requirements

### Requirement: Persist outbound page links on content save

系统 MUST 在有写权限的成员通过页面更新接口写入 `contentJson` 时，从文档 JSON 中解析所有 `pageLink`（或等价）节点的目标页面标识，并将结果同步到 `page_links`：以当前页为 `from_page_id`，目标为 `to_page_id`。同一对 from/to MUST 去重；同步 MUST 使表中该页出链与解析结果一致（删除已不存在的边、插入新增边）。仅更新标题/父级/排序/状态且未带 `contentJson` 的请求 MUST NOT 改写出链。鉴权 MUST 与现有页面写权限一致（`editor`/`admin`）；`viewer` MUST NOT 能通过本路径改写出链。（PRD F-LNK-01）

#### Scenario: Save with page links creates rows

- **WHEN** editor/admin PATCH 某页 `contentJson`，其中含指向同空间其它页面的 `pageLink` 节点
- **THEN** `page_links` 中存在对应 `(from_page_id, to_page_id)` 行（去重后）

#### Scenario: Removed links are deleted on save

- **WHEN** 再次 PATCH 同一页 `contentJson`，移除了先前某条出链
- **THEN** 对应 `page_links` 行不再存在；仍保留的出链行仍在

#### Scenario: Title-only patch leaves links unchanged

- **WHEN** editor/admin 仅 PATCH `title`（或其它非 `contentJson` 字段）
- **THEN** 该页 `page_links` 出链集合不变

#### Scenario: Invalid or out-of-space targets are skipped

- **WHEN** `contentJson` 中某 `pageLink` 的 `pageId` 为空、指向自身、不存在、已软删、或不属于当前页所在空间
- **THEN** 该目标不写入 `page_links`；其它合法出链仍正常同步；请求整体 MUST 不因跳过非法目标而失败（正文仍保存）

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

### Requirement: Warn about inbound links before delete

Web 在删除页面的确认弹窗中 MUST 查询该页反向链接（`GET /pages/:id/backlinks`）。若存在入链，MUST 在弹窗中说明「N 个页面链接到此页，删除后这些链接将显示为断链」；无入链时 MUST 保持原有文案。查询失败 MUST NOT 阻止删除（退回原有文案）。（PRD F-LNK-03）

#### Scenario: Page with backlinks

- **WHEN** editor 对被 2 个页面链接的页面点击删除
- **THEN** 确认弹窗提示 2 个页面链接到此页，删除后显示为断链

#### Scenario: Page without backlinks

- **WHEN** editor 删除一个没有入链的页面
- **THEN** 确认弹窗为原有文案，不出现断链提示

#### Scenario: Backlinks lookup fails

- **WHEN** 查询反向链接失败
- **THEN** 弹窗使用原有文案，删除仍可进行
