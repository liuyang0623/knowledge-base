# Design
## Context
- `pages.search_text` = `title + "\n" + 正文纯文本`（正文空白已折叠为单空格）；仅有标题时只存标题。
- 搜索是 `search_text ILIKE %q% ESCAPE '#'`，`LIMIT 50`，`updatedAt DESC`；`search_text` 当前不对外暴露。
- Web 两处展示：`SpaceSearchBox`（桌面顶栏下拉）、`MobileShell` 搜索列表；都只展示 `title` + `updatedAt`。
## Decisions
### 1. 摘要在服务端截取，返回纯文本
- 新增 `buildSearchSnippet(searchText, title, q)`（`lib/search-snippet.ts`，带单测）：
  - 正文 = `search_text` 第一个 `\n` 之后的部分；无 `\n` → 无正文，返回 `null`
  - 在正文中大小写不敏感查找 `q` 的首次出现；找不到（仅标题命中）→ `null`
  - 窗口：命中点前取 40 字符，总长上限 120 字符；越过开头/结尾时不加省略号，否则前后加「…」
  - 按 Unicode 码点切分（`Array.from`），避免截断代理对（emoji）
- 为什么不在 SQL 里截：`lower()` 与字符偏移在多语言下易错位，JS 实现可单测；50 行的数据量可接受。SQL 用 `left(search_text, 20000)` 限制单行传输量（超长页只在前 2 万字内取摘要，命中更靠后时退化为 `null`）。
- 为什么返回纯文本而不是带 `<mark>` 的 HTML：避免服务端拼 HTML 带来的 XSS 风险，客户端统一渲染。
- 暴露范围：摘要只来自调用者有读权限的页面正文（成员才能搜），不扩大可见数据。
### 2. 客户端高亮
- 新增 `HighlightText({ text, query })`：将 `query.trim()` 做正则转义后按 `gi` 拆分文本，匹配段用 `<mark className="kb-search-mark">` 渲染，其余为普通文本节点。query 为空时原样输出。
- 与服务端语义一致：整串子串、不区分大小写。
- 样式：`kb-search-mark` 浅黄底、继承字色、无额外内边距，深浅色模式可读。
### 3. 展示
- 桌面下拉：标题（高亮）一行；有 `snippet` 时下一行展示摘要（高亮，最多 2 行截断）；更新时间保留为最后一行小字。
- 移动列表：同样结构，摘要最多 2 行。
## Risks
- 摘要来自 `search_text`，历史页面若未重新保存，正文可能还未写入（T-60 迁移只回填标题），此时只显示标题高亮，不报错。
## Rollback
无迁移；回滚即移除 `snippet` 字段与高亮组件，旧客户端忽略多出的字段。
