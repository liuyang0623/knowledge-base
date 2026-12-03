# Spec Delta
## ADDED Requirements
### Requirement: Search result snippet
搜索结果 MUST 包含 `snippet` 字段。当查询词出现在页面正文纯文本中时，`snippet` MUST 为包含首个命中位置的一段纯文本（长度不超过约 120 字符，被截断的一侧以「…」标示）；当仅标题命中或页面没有正文时，`snippet` MUST 为 `null`。`snippet` MUST NOT 含 HTML 标记。匹配 MUST 与搜索一致：整串子串、不区分大小写。（PRD F-SRH-03）
#### Scenario: Body hit returns snippet around match
- **WHEN** 成员搜索一个只出现在某页正文中段的关键词
- **THEN** 该结果的 `snippet` 包含该关键词，且前后被截断处带「…」
#### Scenario: Title-only hit has no snippet
- **WHEN** 关键词只出现在标题中
- **THEN** 该结果 `snippet` 为 `null`
#### Scenario: Case-insensitive match
- **WHEN** 正文含 `Hello` 而查询为 `hello`
- **THEN** 结果命中且 `snippet` 含原文 `Hello`
#### Scenario: Match near start has no leading ellipsis
- **WHEN** 关键词位于正文开头
- **THEN** `snippet` 不以「…」开头
