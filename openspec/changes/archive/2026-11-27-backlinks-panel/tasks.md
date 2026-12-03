# Tasks

## 1. API 与契约

- [x] 1.1 `packages/shared` + `api-client`：反向链接响应类型与 `listBacklinks(pageId)`；typecheck 通过
- [x] 1.2 `GET /pages/:id/backlinks`：成员可读；联表未删来源页；排序约定；integration 覆盖有数据/空列表/非成员 404

## 2. 工作区 UI

- [x] 2.1 实现 `BacklinksPanel`（加载/空态/列表/点击 `selectPage`）；RightRail「链接」Tab live 接入；失败 toast
- [x] 2.2 Mobile Sheet「链接」接入同一面板；Demo 非 live 不展示假「发版流程」类标题（空态或简短说明）
- [x] 2.3 更新 `docs/TECH_DESIGN.md`、`docs/TASKS.md` T-52、`docs/PRD.md` F-LNK-02；相关 typecheck/测试通过

## Workflow follow-up

- apply 完成后归档 `backlinks-panel`，delta 同步进 `openspec/specs/page-links/`
- 下一任务建议：**T-53**（断链提示）或按 TASKS P0 主链继续
