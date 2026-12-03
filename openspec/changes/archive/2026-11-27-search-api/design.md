# Design

## Context

- 页面正文为 TipTap JSON（`content_json`）；无现成全文索引。
- TECH_SELECTION：MVP 用 PostgreSQL（`tsvector` 或 `pg_trgm`）；中文优先可检索体验，Meilisearch 二期。
- TECH_DESIGN 规划前缀 `/search`；空间过滤更自然挂在 `/spaces/:spaceId/search`。见 proposal.md — Why。

## Goals / Non-Goals

**Goals:**

- 成员可在单空间内按关键词搜标题+正文；写路径维护索引字段。
- 中文短词可用（`pg_trgm` / ILIKE），避免依赖结巴分词扩展。

**Non-Goals:**

- UI、高亮、跨空间、评论索引、Meilisearch。

## Decisions

1. **路由**：`GET /api/v1/spaces/:spaceId/search?q=` → `{ results: SearchHit[] }`。  
   - `SearchHit`：`{ id, title, parentId, updatedAt, snippet? }`；MVP `snippet` 可选省略（T-62 再加强）。  
   - 鉴权：`requireUser` + `requireSpaceMember(spaceId)`。

2. **存储**：`pages.search_text Text`（或 `searchText`）存 `title + "\n" + plainFromTipTap(contentJson)`。  
   - 迁移：加列 + `CREATE EXTENSION IF NOT EXISTS pg_trgm` + GIN `(search_text gin_trgm_ops)`（及可选 title 索引）。  
   - 历史页：migrate 后可 SQL 粗回填仅 title，或应用启动/脚本；**正文完整可搜以再次保存为准**（与 T-51 出链策略一致），design/TECH 写明。

3. **抽取**：`services/api/src/lib/tiptap-plain-text.ts` 递归 TipTap JSON，拼接 `text` 节点与常见叶子；跳过 `image` 的 src；`pageLink` 用 `attrs.title`。

4. **查询**：对 trim 后的 `q`：  
   - 空 → `{ results: [] }`（200）。  
   - 非空 → raw `ILIKE` + `ESCAPE '#'`（`%` `_` `#` 转义），`deletedAt IS NULL`，`LIMIT 50`，`updatedAt DESC`。  
   - **选用 ILIKE + trigram GIN**：中文连续子串友好；非 `to_tsvector('english')`。

5. **写路径**：`POST` 创建、`PATCH` 当 `title` 或 `contentJson` 出现时重算 `searchText` 并写入同一事务。

6. **契约**：`@kb/shared` 类型 + 可选 query Zod；`api-client.listSpaceSearch(spaceId, q)`。

## Risks / Trade-offs

- **[Risk] 大 JSON 抽取 CPU** → 仅写时抽取；可接受。  
- **[Risk] 未再保存的旧页正文搜不到** → 文档说明；可选后续 backfill change。  
- **[Risk] ILIKE 前导通配用不到 B-tree** → 依赖 trigram GIN。  
- **[Risk] 扩展权限** → migrate 需 DB 用户能 `CREATE EXTENSION`（本地/CI 已有 superuser 或预装）。

## Migration Plan

1. Prisma migrate：`search_text` + extension + index。  
2. 部署 API。  
3. 回滚：删索引/列；扩展可留。

## Open Questions

- （无）完整历史回填若产品强制上线即全库可搜，另开 chore。
