# Spec Delta: search-ui

## Purpose

在工作区桌面顶栏与移动页面列表顶提供空间内关键词搜索，并跳转到命中页。（PRD F-SRH-01、F-MOB-01）

## ADDED Requirements

### Requirement: Desktop top-bar space search

在已进入某空间工作区（存在空间上下文）时，桌面顶栏搜索控件 MUST 允许成员输入关键词，并调用空间搜索 API 展示结果列表（至少标题）。用户选择某条结果时 MUST 在工作区内打开该页（与侧栏选页一致）。空/仅空白查询 MUST 不展示陈旧结果（清空或折叠）。加载失败 MUST 用 toast，禁止在页面正文插红色错误段。无空间上下文时（如 Demo 首页）MUST NOT 对真 API 报错干扰；可保持禁用或本地占位。（PRD F-SRH-01）

#### Scenario: Desktop member searches and opens

- **WHEN** 成员在空间工作区顶栏输入能命中的关键词并出现结果
- **THEN** 点击某结果后当前工作区打开对应页面

#### Scenario: Desktop empty query clears

- **WHEN** 成员清空搜索框
- **THEN** 结果列表不再展示先前命中

#### Scenario: Desktop search failure

- **WHEN** 搜索 API 失败
- **THEN** 以 toast 提示；不在编辑区正文插入错误段落

### Requirement: Mobile list search uses space API

移动端空间页面列表顶部的搜索 MUST 在成员输入非空关键词时，使用空间搜索 API 展示命中（含正文命中，不仅本地标题包含）。选择命中项 MUST 进入该页详情。空查询 MUST 恢复为未过滤的页面列表（或等价默认列表）。失败同样 toast。（PRD F-SRH-01、F-MOB-01）

#### Scenario: Mobile body-text hit

- **WHEN** 某页正文含关键词而标题不含，成员在移动列表搜索该词
- **THEN** 结果中出现该页，点击可进入详情

#### Scenario: Mobile empty query shows full list

- **WHEN** 成员清空移动搜索框
- **THEN** 显示默认页面列表（非搜索结果态）
