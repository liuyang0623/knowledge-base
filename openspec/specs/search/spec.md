# search Specification

## Purpose

在空间范围内按关键词检索页面标题与正文，为工作区搜索 UI 提供 API。（PRD F-SRH-01/02）

## Requirements

### Requirement: Space-scoped page keyword search

系统 MUST 提供按空间过滤的页面关键词搜索：仅返回调用者作为成员的该空间内、未软删的页面。查询串匹配 MUST 覆盖页面标题与正文纯文本（由 TipTap `contentJson` 抽取的可读文本，不含仅展示用的签名 URL 等噪声优先努力）。空查询或仅空白 MUST 返回空列表或 400（实现选定一种并在 TECH_DESIGN 写明；推荐空列表）。结果 MUST 含足够摘要字段供客户端展示与跳转（至少 `id`、`title`；可含 `updatedAt`、`parentId`）。非成员 MUST NOT 搜索成功（与空间读一致，建议 404）。`viewer` MUST 可搜索。（PRD F-SRH-01、F-SRH-02）

#### Scenario: Member finds by title

- **WHEN** 空间成员以标题中出现的关键词搜索该空间
- **THEN** 命中页出现在结果中

#### Scenario: Member finds by body text

- **WHEN** 某页正文（保存后的 contentJson）含关键词，成员搜索该词
- **THEN** 该页出现在结果中

#### Scenario: Soft-deleted excluded

- **WHEN** 已软删页面曾匹配关键词
- **THEN** 搜索结果不含该页

#### Scenario: Non-member denied

- **WHEN** 非成员请求某空间搜索
- **THEN** 系统拒绝（404）

#### Scenario: Empty query

- **WHEN** 成员提交空或仅空白的查询
- **THEN** 返回空结果列表（或约定的 400）；不抛未处理错误

### Requirement: Search text stays in sync with page writes

系统 MUST 在页面创建或更新 `title` / `contentJson` 时更新该页的可检索文本，使随后搜索能反映最新已保存内容。仅更新与正文无关且不影响标题的字段时，可不重算正文抽取，但 MUST NOT 使标题变更后搜索仍只命中旧标题。（PRD F-SRH-01）

#### Scenario: Title change searchable

- **WHEN** editor 将标题改为含新关键词并保存成功
- **THEN** 用新关键词搜索可命中该页

#### Scenario: Body change searchable

- **WHEN** editor 写入含新关键词的 `contentJson` 并保存成功
- **THEN** 用该关键词搜索可命中该页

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
