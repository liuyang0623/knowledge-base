# Spec Delta
## ADDED Requirements
### Requirement: Highlight matches in search results
Web 搜索结果（桌面顶栏下拉与移动搜索列表）MUST 将标题与 `snippet` 中与当前查询词相同（不区分大小写）的片段以高亮样式展示。有 `snippet` 时 MUST 展示摘要；无 `snippet` 时 MUST 仅展示标题与既有次要信息。高亮 MUST 通过文本拆分渲染，MUST NOT 以 HTML 字符串注入（不使用 `dangerouslySetInnerHTML`）。点击结果的跳转行为保持不变。桌面下拉 MUST 完整显示在编辑器工具栏、正文与右栏之上。（PRD F-SRH-03）
#### Scenario: Title match highlighted
- **WHEN** 用户搜索「周报」，结果标题为「团队周报 12 月」
- **THEN** 标题中「周报」以高亮样式显示
#### Scenario: Body snippet shown and highlighted
- **WHEN** 结果带 `snippet`
- **THEN** 结果项展示摘要，摘要中的查询词高亮
#### Scenario: Special characters are literal
- **WHEN** 查询包含正则特殊字符（如 `a+b`、`(x)`）
- **THEN** 高亮按字面匹配，界面不报错
#### Scenario: Markup in content is not rendered
- **WHEN** 标题或摘要文本含 `<b>` 之类的字符
- **THEN** 以纯文本显示，不被解析为 HTML
#### Scenario: Dropdown is not obscured
- **WHEN** 桌面工作区打开页面且搜索下拉展开
- **THEN** 下拉完整覆盖在编辑器工具栏、正文与右栏之上（顶栏 `relative z-40`，因 `backdrop-filter` 自成层叠上下文）
