## 1. 路由与数据骨架

- [x] 1.1 新增 `/spaces/[spaceId]` 工作区页：鉴权、拉空间/角色/页面列表；`?page=` 深链
- [x] 1.2 抽取 `buildPageTree`（或复用 pages 管理页逻辑）供侧栏/移动列表
- [x] 1.3 空间列表增加「打开」链到工作区；保留「页面」「成员」管理入口

## 2. 桌面壳

- [x] 2.1 `AppShell`/`PageTree`/`EditorPane` 接 `spaceId` + 真数据；选中同步 `?page=`
- [x] 2.2 新建根页（editor+）：Confirm/简单输入 + `createPage`；成功 toast 可选、刷新并选中
- [x] 2.3 内容区展示标题/元信息 + contentJson 占位（非 Tiptap）；viewer 隐藏新建

## 3. 移动壳

- [x] 3.1 `MobileShell` 列表/详情接同一空间真数据；选中与深链一致
- [x] 3.2 移动新建根页（editor+）；空态与加载态

## 4. 清理与文档

- [x] 4.1 工作区路径不再依赖 `demoPages`；`/` demo 壳若保留则注明与工作区分离
- [x] 4.2 更新 `docs/TECH_DESIGN.md` / `docs/TASKS.md`（T-23 状态）与必要时 `WEB_UI` 路由说明
- [x] 4.3 冒烟：登录 → 打开空间 → 树切换 → 深链刷新 → viewer 无新建；失败用 toast
