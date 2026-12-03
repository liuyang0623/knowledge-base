# Proposal
## Why
搜索（T-60/T-61）已能按标题与正文命中页面，但结果只显示标题和更新时间。正文命中时用户看不到关键词出现在哪里，也无法从多个相似标题中挑出想要的那一页（F-SRH-03）。
## What Changes
- API：搜索结果新增可选字段 `snippet`。正文命中时，服务端从已有的 `search_text` 中截取首个命中位置附近的一段纯文本（约 120 字，前后按需加「…」）；仅标题命中时为 `null`
- Web：桌面顶栏下拉与移动搜索列表中，标题与摘要里与查询词相同的部分用 `<mark>` 高亮（不区分大小写）；有摘要时展示摘要，更新时间保留为次要信息
- 高亮在客户端用文本拆分实现，服务端不返回 HTML，不引入 XSS 面
## Non-goals
- 分词、拼音、同义词或模糊匹配（仍是整串 `ILIKE` 子串匹配，Meilisearch → T-304）
- 多处命中的多段摘要、命中次数排序或相关度排序
- 跳转后在正文中定位并高亮关键词
- 键盘上下选择结果（如需另开变更）
## PRD 覆盖
- **F-SRH-03** 结果高亮与点击跳转（点击跳转 T-61 已具备，本次补高亮）
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `search`：结果增加 `snippet`
- `search-ui`：标题与摘要高亮展示
## Impact
- **API** `services/api/src/routes/search.ts`、新增摘要函数（`lib/`）；无迁移
- **shared**：`SearchHit.snippet?: string | null`
- **Web**：`space-search-box.tsx`、`mobile-shell.tsx` 搜索列表；新增高亮组件
- **桌面 / 移动壳**：同 Web，无原生改动
