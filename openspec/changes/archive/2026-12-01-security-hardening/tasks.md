# Tasks

## 1. XSS 与编辑器链接

- [x] 1.1 审计 `apps/web` / `packages/ui` / `packages/editor`：无未消毒 HTML 出口；评论/通知保持安全文本渲染；记录发现项
- [x] 1.2 TipTap `Link` 限制为 `http`/`https`（拒绝 `javascript:` 等）；加单测或最小回归用例

## 2. 上传加固

- [x] 2.1 complete：当 HEAD 提供 Content-Type 时与登记 MIME 比对，不一致拒绝；补 integration 用例
- [x] 2.2 快速复查 key 生成、读 URL 成员鉴权与 MIME/大小白名单；缺口则最小修补否则记「已符合」

## 3. 鉴权回归与文档

- [x] 3.1 运行 authz / files 相关 integration 测试并记录结果；缺失否定路径则快补
- [x] 3.2 写 `docs/SECURITY.md`（或 OPS 安全节）：XSS / 上传 / 鉴权结论与残余风险；链到 TASKS/OPS；T-130 → done（归档时可同步）

## Workflow follow-up

- 归档 `security-hardening` 并 sync 主规格
- 下一：`T-132` `demo-compose-seed` 或 `T-121` 轻编辑
