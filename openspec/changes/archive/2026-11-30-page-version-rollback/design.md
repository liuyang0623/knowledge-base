# Design

## Context

T-100 已在 PATCH 时写快照；T-101 提供列表/只读预览。`VersionsPanel` 预览 Dialog 尚无回滚。TECH §4.12 拟定 `POST /pages/:id/versions/:versionId/restore`。

## Goals / Non-Goals

**Goals:**

- 服务端原子回滚 + 新版本写入（F-VER-04）
- Web 确认后回滚并刷新编辑器/列表

**Non-Goals:**

- diff、保留截断、自动合并冲突

## Decisions

1. **API**  
   - `POST /pages/:id/versions/:versionId/restore`，无 body（或空 `{}`）  
   - 成功 → `{ page: PageDetail }`（与 GET/PATCH 页响应同形，便于前端直接 `setActivePage`）  
   - 鉴权：`loadActivePage` + `requireSpaceEditor`；version `findFirst({ id, pageId })`，否则 404

2. **事务顺序（同 txn）**  
   1. 读取目标 version  
   2. `pageVersion.create`：当前页 `title`/`contentJson`/`createdById=user`（保护 tip）  
   3. `page.update`：历史 `title`/`contentJson`，刷新 `searchText`、`updatedById`  
   4. `syncPageLinksFromContent`（与 PATCH content 一致）  
   5. `pageVersion.create`：回滚后页状态（记录「谁在何时回滚到该内容」）  
   - 不修改/删除既有 version 行  
   - tip 与目标内容完全相同时仍写 tip 快照亦可（实现简单；T-103 再谈去重）

3. **与 PATCH 快照规则**  
   - restore 自管双快照，不复用「仅 contentJson 触发一条」的 PATCH 分支，避免漏 tip 或重复语义不清。

4. **Web**  
   - 预览 Dialog 底栏：可编辑角色显示「回滚到此版本」→ `ConfirmDialog`（文案说明将覆盖当前正文并生成新版本）  
   - 成功：`toast.success`；调用 workspace 刷新 `activePage`（或用响应 page）；关闭预览；版本列表 `refetch`  
   - 失败：关确认框 + `toast.error`  
   - viewer：不展示回滚按钮

5. **契约**  
   - `@kb/api-client`：`restorePageVersion(pageId, versionId)`  
   - shared 可复用现有 `Page` 类型，无需新实体

## Risks / Trade-offs

- **[Risk] 双快照使列表变长** → 可接受；T-103 截断。  
- **[Trade-off] 无「仅恢复正文不改标题」开关** → MVP 整页恢复。

## Migration Plan

- 无 DB 迁移。回滚本变更：隐藏按钮 + 下线路由即可。

## Open Questions

- （无）
