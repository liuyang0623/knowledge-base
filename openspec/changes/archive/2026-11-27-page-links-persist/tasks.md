# Tasks

## 1. 出链解析与同步

- [x] 1.1 在 `services/api` 新增 `extractPageLinkIds(contentJson)`：递归收集 TipTap `pageLink.attrs.pageId`，去重；单测覆盖嵌套/缺字段/重复
- [x] 1.2 实现 `syncPageLinksFromContent({ fromPageId, spaceId, contentJson, tx })`：校验同空间未软删且非自身后，按 from 全删全插；单测或路由测覆盖合法/非法目标

## 2. 接入 PATCH

- [x] 2.1 `PATCH /pages/:id`：当 body 含 `contentJson` 时与 `page.update` 同事务调用同步；仅 title 等字段不触碰 `page_links`；扩展 `pages.integration.test.ts` 覆盖 Scenario（创建边 / 移除边 / title-only）
- [x] 2.2 更新 `docs/TECH_DESIGN.md`（4.7.2 / 出链）与 `docs/TASKS.md` T-51 状态；`pnpm` 相关 typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `page-links-persist`，并将 delta 同步进 `openspec/specs/page-links/`
- 下一任务：**T-52** `backlinks-panel`
