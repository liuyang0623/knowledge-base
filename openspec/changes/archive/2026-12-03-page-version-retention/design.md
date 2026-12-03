# Design
## Context
- `page_versions(id, page_id, title, content_json, created_by_id, created_at)`；写入点：
  - `PATCH /pages/:id`：含 `contentJson`，或状态变为 `published` 时写一条（同一请求最多一条，与页面更新同事务）
  - `POST /pages/:id/versions/:versionId/restore`：同事务写两条（回滚前状态、回滚后状态）
- 版本列表 `take: 50`，按 `created_at desc`。
- 自动保存防抖 800ms；本地最大单页 102 个版本。
- 首页 `GET /home` 的「最近编辑」用 `page_versions.created_at`（`created_by_id = 我`）作为活动时间之一。
## Decisions
### 1. 快照类型与时间列
- `kind TEXT NOT NULL DEFAULT 'edit'`，取值 `edit | publish | restore`（`CHECK` 约束；用 TEXT 而非 PG enum，以后加类型不用改 enum）
- `updated_at TIMESTAMP NOT NULL`，迁移时回填 `= created_at`
- 存量全部视为 `edit`：无法从历史数据区分发布快照；影响仅是「存量最新一条若其实是发布快照，下一次编辑可能被合并进去」，可接受
### 2. 合并规则（仅 PATCH 的正文保存）
本次请求需要快照时：
- 若本次是发布（状态变为 `published`）→ 新增 `kind=publish`
- 否则（正文保存）：在事务内读该页最新一条版本（`created_at desc, id desc`），满足**全部**条件则更新它（`title`、`content_json`、`updated_at = now()`）：
  - `kind = 'edit'`
  - `created_by_id = 当前用户`
  - `now() - created_at < 10 分钟`
- 否则新增 `kind=edit`
- 窗口以会话**开始时间**（`created_at`）计算而不是滑动：连续编辑 1 小时会得到约 6 个版本，而不是 1 个，保证长时间编辑仍有中间点可回滚
- 回滚写入的两条都是 `kind=restore`，永不被合并；回滚之后的第一次编辑必然新增
### 3. 截断
- 常量 `PAGE_VERSION_RETENTION = 50`（`lib/page-versions.ts`），版本列表 `take` 也用它
- 每次**新增**快照后（合并更新不改变数量，不触发），同事务执行：
  ```sql
  DELETE FROM page_versions
  WHERE page_id = $1 AND id NOT IN (
    SELECT id FROM page_versions WHERE page_id = $1
    ORDER BY created_at DESC, id DESC LIMIT 50)
  ```
- 排序加 `id` 作为同一时间戳的确定性次序
- 回滚一次新增两条，截断在两条都写入后执行一次
### 4. 列表与 UI
- `PageVersionSummary.updatedAt`；列表排序仍按 `created_at desc`（与截断顺序一致）
- 版本面板显示 `updatedAt`（这个版本内容最后写入的时间）；`kind` 暂不对外暴露（Non-goal：发布/回滚标签）
### 5. 首页
- `recentPages` 的版本来源时间改为 `page_versions.updated_at`，否则合并后会显示会话开始时间而不是最后一次保存时间
### 6. 存量清理脚本
- `services/api/scripts/prune-page-versions.ts`（`tsx` 运行；`package.json` 加 `versions:prune`）
- 默认 dry-run：输出每个超限页面的 id 与将删除数量，以及总数
- `--apply`：按页面逐个在事务内执行与第 3 节相同的 DELETE
- 不做合并回填（历史快照无法可靠判断会话边界，且列表已不可见）
## Risks
- 删除不可逆：截断只删第 51 个及以后（列表本就不显示）；脚本默认 dry-run，文档要求先备份
- 并发保存：同一用户两个标签页并发 PATCH，事务内读最新再更新，最坏是后写覆盖同一编辑快照，与页面本身 last-write-wins 一致
- `prisma migrate dev` 会再次提议删除 `pages_search_text_trgm_idx`，生成后必须删掉
## Rollback
回滚代码；迁移 down：删除 `kind`、`updated_at` 列与 CHECK 约束。已被截断删除的版本无法恢复（需从备份恢复）。
