## 1. 数据
- [x] 1.1 Prisma：`PageVersion.kind String @default("edit")`、`updatedAt DateTime @default(now())`；迁移 `20261203093310_page_version_retention` 手写 `CHECK (kind IN ('edit','publish','restore'))`，`updated_at` 先可空、回填 `= created_at` 再设 NOT NULL；删掉误提议的 `DROP INDEX "pages_search_text_trgm_idx"`；先备份（`backups/knowledge_base_20261203_173248.sql.gz`，含 186 行版本）再 run migrate；迁移注释写回滚
## 2. API
- [x] 2.1 `lib/page-versions.ts`：`PAGE_VERSION_RETENTION = 50`、`EDIT_MERGE_WINDOW_MS = 10 分钟`；`writeEditSnapshot`（合并或新增+截断）、`addPageVersion`、`prunePageVersions`、`prunePageVersionsAcrossPages`（可按 `pageIds` 限定范围）
- [x] 2.2 `PATCH /pages/:id`：发布 → `publish` 新增 + 截断；正文保存 → 合并或新增 `edit`
- [x] 2.3 restore：两条 `restore`，写完后截断一次
- [x] 2.4 版本列表 `take` 用 `PAGE_VERSION_RETENTION`，排序加 `id`；`PageVersionSummary.updatedAt`（shared + `public-page-version.ts`）
- [x] 2.5 `routes/home.ts`：版本来源时间改为 `updated_at`
## 3. 测试
- [x] 3.1 新文件 `page-version-retention.integration.test.ts`（7 例）：同人窗口内合并（数量、内容、`updatedAt`、列表字段）；窗口不滑动；换人新增；发布不被合并且编辑后新增；回滚两条 `restore` 后编辑新增；50 上限删最早一条、其他页不受影响、合并不截断、列表返回 50 条；满 50 时回滚恰删两条
- [x] 3.2 调整 `pages.integration.test.ts` 的回滚用例（回拨第一条 `created_at` 以产生两个版本）
- [x] 3.3 首页测试补「合并后 `at` 为最后一次保存时间」；原用例改为比较 `updatedAt`
- [x] 3.4 清理函数测试：dry-run 不删、apply 后 ≤ 50、空范围不动（始终限定测试页面，避免触及本地真实数据）
## 4. 脚本与 Web
- [x] 4.1 `services/api/scripts/prune-page-versions.ts` + `versions:prune`（默认 dry-run，`--apply` 删除）；新增 `tsconfig.scripts.json` 并接入 `typecheck`，脚本受类型检查
- [x] 4.2 `versions-panel.tsx` 列表与预览显示 `updatedAt`
## 5. 文档与验证
- [x] 5.1 更新 `docs/TECH_DESIGN.md` §4.11 / §4.11a / §4.11c、`docs/OPS.md` §4.3、`docs/PRD.md` F-VER-05、`docs/TASKS.md` T-103
- [x] 5.2 跑 typecheck、API 全量测试；lint 不新增问题
- [x] 5.3 手动冒烟（用户已验证）：连续编辑一段正文 → 版本面板只多一条且时间随保存更新 → 发布 → 多一条 → 再编辑 → 又多一条；`versions:prune`（演练）看到超限页面；由用户决定是否 `--apply`
