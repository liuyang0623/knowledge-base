## 1. API 摘要
- [x] 1.1 `packages/shared`：`SearchHit` 增加 `snippet: string | null`
- [x] 1.2 `services/api/src/lib/search-snippet.ts`：`buildSearchSnippet` + 单测（正文中段命中带双侧省略号、开头/结尾命中无对应省略号、仅标题命中为 null、无正文为 null、大小写不敏感、emoji 不被截断）
- [x] 1.3 `routes/search.ts`：查询多取 `left(search_text, 20000)`，结果附 `snippet`
- [x] 1.4 `search.integration.test.ts`：正文命中返回含关键词的 snippet；仅标题命中 snippet 为 null
## 2. Web 高亮
- [x] 2.1 新增 `HighlightText` 组件（正则转义、`gi` 拆分、`<mark>`；不用 `dangerouslySetInnerHTML`）与 `kb-search-mark` 样式
- [x] 2.2 `SpaceSearchBox`：标题与摘要高亮，摘要最多 2 行，保留更新时间
- [x] 2.3 `MobileShell` 搜索列表：同上
## 3. 文档与验证
- [x] 3.1 更新 `docs/TECH_DESIGN.md` §4.8（`snippet` 字段与高亮）、`docs/TASKS.md`（T-62 状态）
- [x] 3.2 跑 typecheck、API 单测与集成测试；lint 不新增问题
- [x] 3.4 修复冒烟发现的下拉被遮挡：顶栏 `relative z-40`（`backdrop-filter` 使 header 自成层叠上下文，下拉 `z-50` 低于编辑器工具栏 `sticky z-20` 与右栏）
- [x] 3.3 手动冒烟（用户已验证）：桌面顶栏搜索标题词 → 标题高亮；搜索正文中段词 → 摘要出现且高亮、两侧「…」；输入 `a+b`/`(` 不报错；移动视图同样表现；点击结果正常跳转
