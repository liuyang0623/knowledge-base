# Design

## Context

- 表 `page_links` 与 Prisma `PageLink` 已存在：`from_page_id` / `to_page_id` 唯一对，两端 `ON DELETE CASCADE`。
- T-50 写入 TipTap JSON：`{ type: "pageLink", attrs: { pageId, title } }`。
- `PATCH /pages/:id`（`requireSpaceEditor`）已更新 `contentJson`，目前不同步出链。见 proposal.md — Why。

## Goals / Non-Goals

**Goals:**

- 在正文保存路径上可靠同步出链边，供 T-52 查询入链。
- 解析与校验放在服务端，不信任前端单独上报链接列表。
- 非法目标跳过且不影响正文保存成功。

**Non-Goals:**

- 新增公开「出链/入链」HTTP API（T-52）。
- 迁移历史文档批量回填（可后续脚本；MVP 以「下次保存」为准）。
- 改编辑器节点 schema。

## Decisions

1. **同步时机**：仅当 PATCH body 含 `contentJson` 时同步；与「title-only 不变出链」场景一致。  
   - 备选：每次 PATCH 都重算 — 无必要且多一次读 JSON。

2. **解析方式**：递归遍历 TipTap JSON `type === "pageLink"` 收集 `attrs.pageId`（字符串 UUID），`Set` 去重；忽略缺 attrs / 非字符串。  
   - 备选：正则扫 HTML — 源真相是 JSON，不采用。

3. **目标校验**：在同事务或紧随 update 的步骤中，查询候选 id：`spaceId` 匹配、`deletedAt` 为空、且 `id !== fromPageId`；不满足则丢弃。  
   - 不因非法目标使 PATCH 失败，避免脏文档卡死保存。

4. **写入策略**：对 `fromPageId = 当前页`：`deleteMany` 不在新集合中的行 + `createMany` 新增（`skipDuplicates`）；或「先删该 from 全部再插入全集」。推荐 **差量 delete + createMany**，行少时可接受；文档出链通常个位数到几十。  
   - 备选：全删全插 — 更简单，`created_at` 会刷新；可接受。**采用全删全插**以降低竞态与代码量（MVP）。

5. **事务**：`page.update` 与出链同步放在同一 `prisma.$transaction`，避免正文已写、出链失败导致不一致。

6. **代码位置**：`services/api/src/lib/page-links.ts`（`extractPageLinkIds` + `syncPageLinksFromContent`）；`pages.ts` PATCH 在 `contentJson` 分支调用。共享包无需 Zod 出链 schema（无新 API 字段）。

7. **历史数据**：不强制 migrate 回填；TECH_DESIGN / TASKS 注明「保存后生效」。T-52 前可选手动脚本，本变更不做。

## Risks / Trade-offs

- **[Risk] 大文档遍历 CPU** → 出链节点少；JSON 已在请求体，成本可接受。  
- **[Risk] 全删全插刷新 `created_at`** → MVP 无依赖该字段排序；可接受。  
- **[Risk] 旧文档未再保存则无出链行** → 文档说明；T-52 空态正常。  
- **[Risk] CASCADE 删目标页会删边** → 已有 schema；断链 UI 归 T-53。

## Migration Plan

- 无 schema 变更 → 无需新 Prisma migrate。  
- 部署后新保存即写入；回滚代码即可停止同步（表数据可保留）。

## Open Questions

- （无）历史回填若产品强制「上线即全量有边」，另开 chore change。
