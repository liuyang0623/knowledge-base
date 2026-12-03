# Proposal
## Why
正文自动保存防抖为 800ms，每次保存都会写一条版本快照（T-100）。本地已有页面积累 102 个版本，但版本列表只返回最近 50 个，其余的在界面上看不到也用不上，只占空间（F-VER-05）。如果只按 PRD 原文「保留最近 50 版」截断，连续写几分钟就会产生 50 个几乎一样的快照，前一天的历史会被挤掉，回滚形同虚设。
## What Changes
- **合并编辑快照**：同一用户在 10 分钟内的连续正文保存，更新其上一个编辑快照，而不是新增；超过 10 分钟、换人编辑、上一个快照是发布或回滚产生的，才新增
- **区分快照类型**：`page_versions` 新增 `kind`（`edit` / `publish` / `restore`）与 `updated_at`；发布与回滚的快照永远不被合并
- **截断**：每次新增快照后，在同一事务内只保留该页最近 50 个版本，更早的删除；版本列表上限与保留数使用同一常量
- **版本列表**：返回 `updatedAt`（该版本最后一次内容写入时间），面板显示这个时间
- **首页「最近编辑」**：我的活动时间改用版本的 `updated_at`
- **存量清理脚本**：`pnpm --filter @kb/api versions:prune`，默认只演练并输出将删除的数量，加 `--apply` 才删除
## Non-goals
- 保留数或时间窗口做成环境变量 / 空间级配置
- 「固定 / 收藏」某个版本使其不被截断
- 按时间分层保留（如每天保留一个）
- 版本 diff 对比、版本列表分页
## 风险与不可逆操作
- 截断与清理脚本会**永久删除**历史版本。被删的是每页第 51 个及更早的版本，这些版本当前在版本列表中本就不可见；运行脚本前应先执行 `scripts/backup-postgres.sh`
- 合并后同一编辑会话内的中间状态不再单独保留，只保留会话结束时的内容
## PRD 覆盖
- **F-VER-05** 版本保留策略（最近 50 版 + 10 分钟编辑会话合并）
- 调整 **F-VER-01** 的快照粒度：保存时生成快照，同一会话内合并
## Capabilities
### New Capabilities
- （无）
### Modified Capabilities
- `page-versions`：快照合并规则、快照类型、保留截断、列表 `updatedAt`
- `workspace-home`：「最近编辑」活动时间取版本最后写入时间
## Impact
- **数据**：迁移新增 `kind`（默认 `edit`，存量全部为 `edit`）、`updated_at`（存量回填为 `created_at`）
- **API**：`routes/pages.ts`（PATCH 快照、restore）、新增 `lib/page-versions.ts`（合并与截断）、`routes/home.ts`、`lib/public-page-version.ts`；新脚本 `scripts/prune-page-versions.ts`
- **shared**：`PageVersionSummary.updatedAt`
- **Web**：`versions-panel.tsx` 显示 `updatedAt`
- **测试**：现有回滚测试依赖「同一用户两次保存产生两个版本」，需要调整
