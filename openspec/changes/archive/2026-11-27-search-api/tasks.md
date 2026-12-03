# Tasks

## 1. 索引字段与抽取

- [x] 1.1 Prisma：`pages.search_text` + migrate（`pg_trgm` + GIN）；注明 rollback；本地 migrate 成功
- [x] 1.2 实现 TipTap → plain text 抽取与 `buildPageSearchText(title, contentJson)`；单测覆盖 text/pageLink/跳过 image src

## 2. 写路径与搜索 API

- [x] 2.1 创建/PATCH 在 title 或 contentJson 变更时写入 `searchText`（同事务）
- [x] 2.2 `GET /spaces/:spaceId/search?q=`：成员、未软删、ILIKE、limit、空 q；shared + api-client；integration：标题命中/正文命中/软删排除/非成员 404
- [x] 2.3 更新 `docs/TECH_DESIGN.md`、`docs/TASKS.md` T-60、`docs/PRD.md` F-SRH-01/02；typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `search-api`，delta 同步进 `openspec/specs/search/`
- 下一任务：**T-61** `search-ui`
