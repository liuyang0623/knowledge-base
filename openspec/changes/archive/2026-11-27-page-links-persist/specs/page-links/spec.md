# Spec Delta: page-links

## Purpose

在页面正文保存时解析 TipTap `pageLink` 出链并持久化到 `page_links`，为反向链接与断链治理提供数据基础。（PRD F-LNK-01）

## ADDED Requirements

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
