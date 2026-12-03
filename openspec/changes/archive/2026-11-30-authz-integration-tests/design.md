# Design

## Context

见 `proposal.md`。现有 `*.integration.test.ts` 已含部分 outsider 用例；本变更侧重**集中矩阵 + 缺口补齐**，避免重复造轮子。

## Goals / Non-Goals

**Goals:**

- 一张清晰的跨空间/跨用户否定路径矩阵，可维护
- 补齐明显缺口；与现状态码约定对齐

**Non-Goals:**

- 重构全部路由；改产品行为（除非测出漏洞）

## Decisions

1. **文件组织**  
   - 优先新增 `services/api/src/routes/authz.integration.test.ts`（或 `lib/authz.integration.test.ts`）集中矩阵；已有断言保留，矩阵引用/精简重复可选。

2. **角色夹具**  
   - 复用现模式：admin/editor/viewer + outsider；两空间交叉（A 成员不在 B 空间）。

3. **状态码**  
   - 读非成员资源：跟随现状（多处 404）；写：403/404。矩阵表在测试注释或 TECH 一小节列出。

4. **范围（MVP 矩阵）**  
   - spaces：非成员不能读详情/列表成员/改成员  
   - pages：非成员 CRUD 失败  
   - comments：非成员 list/post 失败  
   - notifications：不能 read 他人 id  
   - search：非成员搜空间失败  
   - files：若测试成本高可点到为止（已有 files 测试则挂一条）

5. **无 DB**  
   - `describe.runIf(hasDb)` 与现一致。

## Risks / Trade-offs

- **[Risk] 与旧用例重复** → 矩阵保持短小；旧用例不强制删除。  
- **[Risk] 发现真漏洞** → 本 change 可最小修复并在 design/tasks 注明；大改另开 change。

## Migration Plan

- 仅测试/文档；无迁移。

## Open Questions

- （无）
