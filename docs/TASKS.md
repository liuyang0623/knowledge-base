# MVP 任务清单（按依赖排序）

| 项 | 内容 |
|---|---|
| 依据 | [PRD v0.2](./PRD.md)、[TECH_SELECTION v0.1](./TECH_SELECTION.md)、[UI_LAYOUT](./UI_LAYOUT.md) |
| 用途 | 每个任务 ≈ 一次 OpenSpec Propose / 一个可交付变更 |
| 状态 | `done` / `ready` / `blocked` |
| 更新 | 2026-11-26 |

**编号约定（统一口径）**：

- 唯一任务号是 **`T-##`**（如 `T-20`、`T-21`）。聊天、OpenSpec change 说明、归档备注、Depends **一律用这个号**。
- **Depends** 列只写其它任务的 `T-##`（或多个用顿号/逗号），不要写 Phase、不要写「第 N 步」。
- **Phase 0–9** 只是分组标题，不是任务号；不要说「Phase 2 的第 1 个 = T-20」以外的平行序号。
- OpenSpec change 名用表中 **Change 建议**（如 `spaces-crud`），并在文案里同时写清对应 **`T-##`**。

**用法**：按 Depends 拓扑推进；同「并行组」可并行 Propose，但不要跳过未完成的前置 `T-##`。

---

## 图例

| 列 | 含义 |
|---|---|
| ID | 任务号 `T-##`（跨文档 / Agent / 对话唯一引用） |
| 优先级 | P0 阻塞验收 / P1 重要 / P2 可砍 |
| Depends | 必须先完成的任务号（同为 `T-##`） |
| PRD | 对应需求编号 |

---

## Phase 0 — 基建（完成）

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD / 说明 |
|---|---|---|---|---|---|---|
| T-00 | 仓库 monorepo + pnpm + Compose + API/Web 骨架 | P0 | — | **done** | — | M0；已落地 |
| T-01 | 详细设计 `docs/TECH_DESIGN.md`（表、API、序列、目录约定） | P0 | T-00 | **done** | `tech-design-baseline` | 见 [TECH_DESIGN.md](./TECH_DESIGN.md)；随 OpenSpec 滚动更新 |
| T-02 | CI 空壳（lint / typecheck / test / build） | P1 | T-00 | **done** | `ci-baseline` | 见 `docs/CI_GITHUB.md`、`.github/workflows/`；CodeRabbit 需仓库 Admin 安装 App |
| T-03 | 环境与运维约定（`.env`、备份脚本说明、健康检查文档） | P1 | T-00 | **done** | `ops-baseline` | 见 [OPS.md](./OPS.md)、`scripts/backup-postgres.sh` |

---

## Phase 1 — 账号与会话（M1 起点）

> 之后一切写操作都依赖鉴权。先做这个。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-10 | 用户注册 / 登录 / 登出 + Session Cookie | P0 | T-01 | **done** | `auth-session`（已归档 2026-11-25） | F-ACC-01；含注册验证码 + GitHub OAuth；SMTP/GitHub 密钥可后配 |
| T-11 | 当前用户 `me` + Web 登录/注册页接入 API | P0 | T-10 | **done**（含于 auth-session） | `auth-web-ui` | F-ACC-01、F-WEB-01 |
| T-12 | 个人资料（昵称、头像上传入口） | P1 | T-10、T-40 | **done** | `user-profile`（已归档 2026-12-03） | F-ACC-02；头像依赖对象存储时可后做 |
| T-13 | 头像在评论、成员列表、版本作者、@ 选择器等位置显示（各作者字段带 `avatarUrl`） | P2 | T-12 | **done** | `avatar-everywhere`（已归档 2026-12-03） | F-ACC-02 延伸；T-12 只在头像菜单与资料页显示 |

**并行组**：无（严格串行到 T-11）。

---

## Phase 2 — 空间、成员与页面树

> 没有空间就没有页面；没有角色就没有编辑器只读。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-20 | 空间 CRUD（创建 / 重命名 / 归档）API + Web | P0 | T-11 | **done** | `spaces-crud`（已归档 2026-11-26） | F-SPC-01 |
| T-21 | 空间成员与角色（admin / editor / viewer）服务端强制鉴权 | P0 | T-20 | **done** | `space-members-rbac`（已归档 2026-11-26） | F-SPC-02、NF-03 |
| T-22 | 页面 CRUD（建页、父级、软删、草稿/发布、元信息）API | P0 | T-21 | **done** | `pages-crud`（已归档 2026-11-27） | F-PAG-01/04/05/06 |
| T-23 | 页面树 UI + 导航（接真数据，替换 demo） | P0 | T-22 | **done** | `page-tree-ui`（已归档 2026-11-27） | F-PAG-02、UI_LAYOUT |
| T-24 | 页面移动父级与排序 | P1 | T-23 | **done** | `page-reorder`（已归档 2026-12-03） | F-PAG-03 |
| T-25 | 工作区首页（最近编辑、空间入口、未读入口占位） | P1 | T-23 | **done** | `workspace-home`（已归档 2026-12-03） | PRD §6 |

**并行组**：T-24 ∥ T-25（均依赖 T-23）。

---

## Phase 3 — 编辑器存取与文件（M1 核心）

> 依赖页面实体与 RBAC；对象存储可与编辑器基础并行启动，但「插图」依赖上传。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-30 | Tiptap 基础块 + JSON 读写 API + 自动保存（防抖、失败提示） | P0 | T-23 | **done** | `editor-json-autosave`（已归档 2026-11-27） | F-EDT-01/04、NF-02/05；schema 已有，缺可见插入入口 → T-33/T-34 |
| T-31 | Viewer 只读模式（按角色禁用编辑） | P0 | T-30、T-21 | **done** | `editor-readonly` | F-EDT-07 |
| T-32 | Markdown 快捷输入（`#` 标题、`-`/`1.` 列表、`[]` 待办、`` ``` `` 代码等） | P1 | T-30 | **done** | `editor-markdown-shortcuts` | F-EDT-06 |
| T-33 | Slash `/` 命令插入常用块（标题、有序/无序列表、待办、代码块、引用、分割线；可列图片/页面链接） | P1 | T-30 | **done** | `editor-slash-commands` | F-EDT-02 |
| T-34 | 编辑器格式工具栏：常用块/标记一键切换 + 工具栏视觉样式（分组、激活态；收敛现有链接/图片入口） | P1 | T-30 | **done** | `editor-formatting-toolbar` | F-EDT-08；桌面主路径，移动可精简 |
| T-35 | 表格块：插入/增删行列、基础编辑，进入 `contentJson` 与自动保存 | P1 | T-30 | **done** | `editor-table-block` | F-EDT-09；Slash/工具栏可复用 T-33/T-34 入口 |
| T-36 | 代码块语法高亮 + 主流语言选择（编辑/只读均着色） | P1 | T-30 | **done** | `editor-code-highlight` | F-EDT-10 |
| T-40 | S3/MinIO 预签名上传 + 文件元数据 + MIME/大小限制 | P0 | T-10（运行时需 MinIO/S3） | **done** | `file-upload-s3` | PRD §7、TECH §4.4 |
| T-41 | 编辑器图片上传并插入 | P0 | T-30、T-40 | **done** | `editor-image-upload` | F-EDT-03 |

**并行组**：T-40 可与 T-20–T-23 并行（仅需 T-10）；编辑体验补齐建议顺序 **T-33 → T-34 → T-32**（Slash 与工具栏可部分并行）；**T-35** 表格可与工具栏入口并行或紧随 T-34。

---

## Phase 4 — 链接、搜索与权限打磨（M2）

> 出链解析依赖保存路径；搜索依赖正文/标题已入库。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-50 | 正文内页面链接插入（`[[页面]]` / pageLink） | P0 | T-30 | **done** | `editor-page-links` | F-EDT-05 |
| T-51 | 保存时解析出链 → `page_links` 持久化 | P0 | T-50 | **done** | `page-links-persist` | F-LNK-01 |
| T-52 | 反向链接面板（RightRail / 移动 Sheet） | P0 | T-51 | **done** | `backlinks-panel` | F-LNK-02、UI_LAYOUT |
| T-53 | 断链提示（目标软删） | P1 | T-51 | **done** | `broken-link-hints`（已归档 2026-12-03） | F-LNK-03 |
| T-60 | PG 全文/模糊搜索 API（标题+正文，按空间过滤） | P0 | T-30 | done | `search-api` | F-SRH-01/02 |
| T-61 | 搜索 UI（桌面顶栏 + 移动列表顶）与跳转 | P0 | T-60、T-23 | done | `search-ui` | F-SRH-01、F-MOB-01 |
| T-62 | 结果高亮 | P1 | T-61 | **done** | `search-highlight`（已归档 2026-12-03） | F-SRH-03 |
| T-70 | 水平越权测试套件（跨用户/跨空间） | P0 | T-21、T-22 | done | `authz-integration-tests` | NF-03 |

**并行组**：T-50 链 ∥ T-60 链 ∥ T-70（T-70 最早可在 T-22 后启动）。

---

## Phase 5 — 评论、@、版本、通知（M3）

> 通知中心必须先有「事件 → 记录 → 渠道」骨架，再接评论/@；版本可与评论并行。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-80 | 通知中心核心：事件入队、落库、列表/未读/已读、深链字段 | P0 | T-11 | done | `notifications-core` | F-NTF-01、F-ACC-03、F-NTF-E* |
| T-81 | 用户通知偏好（站内常开、邮件开关） | P0 | T-80 | done | `notification-preferences` | F-NTF-03 |
| T-82 | 邮件渠道适配器 + Redis 队列工人（失败重试） | P0 | T-80、T-81 | done | `notification-email` | F-NTF-02、NF-07/08 |
| T-83 | Web 通知中心 UI + 顶栏未读数 | P0 | T-80 | done | `notifications-web-ui` | F-ACC-03 |
| T-90 | 整页评论与回复 API + UI（MVP 锚点默认整页） | P0 | T-23、T-80 | done | `page-comments` | F-CMT-01/02 |
| T-91 | 结构化 @用户（评论；正文 mention 可同变更或紧随） | P0 | T-90、T-30 | done | `mentions` | F-MEN-01 |
| T-92 | @ / 评论回复 → 通知事件（不直调邮件 SDK） | P0 | T-91、T-80 | done | `mention-comment-notify` | F-MEN-02、F-NTF-E01/E02 |
| T-93 | 「页面被评论」通知（可选） | P1 | T-92 | **done** | `page-commented-notify`（已归档 2026-12-03） | F-NTF-E03 |
| T-94 | 评论已解决（整页线程；块级评论上线后沿用） | P1 | T-90 | **done** | `comment-resolve`（已归档 2026-12-03） | F-CMT-03 |
| T-100 | 保存/发布时版本快照 | P0 | T-30 | done | `page-versions-snapshot` | F-VER-01 |
| T-101 | 版本列表 + 只读预览 | P0 | T-100 | done | `page-versions-ui` | F-VER-02/03 |
| T-102 | 回滚：历史内容写入并产生新版本 | P0 | T-101 | done | `page-version-rollback` | F-VER-04 |
| T-103 | 版本保留策略（如最近 50） | P2 | T-100 | **done** | `page-version-retention`（已归档 2026-12-03） | F-VER-05 |
| T-110 | Web Push（可选，P1；建立设备表、投递记录、推送队列，T-200/T-201 复用） | P1 | T-80、T-81 | **done** | `notification-web-push`（已归档 2026-12-04） | F-NTF-04 |

**并行组**：
- 通知骨架 T-80→83 ∥ 版本 T-100→102（T-100 仅需 T-30）
- 评论链 T-90→92 接在 T-80 之后
- T-82 ∥ T-83（均需 T-80）

**产品默认（可在 Propose 时改）**：MVP 评论 = **整页**；Web Push = **不阻塞 M3 验收**。

---

## Phase 6 — 三端壳与体验对齐（M4）

> 同一 API；壳不复制业务。移动布局骨架已有，此处接真流程。

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-120 | 移动壳接真数据：列表→详情→Sheet（评论/链接/版本） | P0 | T-23、T-90、T-52、T-101 | done | `mobile-shell-live` | F-MOB-01、UI_LAYOUT |
| T-121 | 移动端轻编辑 | P1 | T-120、T-30 | **done** | `mobile-light-edit` | F-MOB-02 |
| T-122 | Tauri 2 桌面壳加载 Web + 外链 | P0 | T-11 | done | `desktop-tauri-shell` | F-DES-01 |
| T-123 | Capacitor 移动壳（或先 PWA） | P0 | T-120 | done | `mobile-capacitor-shell` | F-MOB-01、F-SYNC-01 |
| T-124 | 三端 Cookie/会话策略验证 | P0 | T-122、T-123 | done | `cross-client-session` | F-SYNC-01 |

**并行组**：T-122 可较早启动（Web 登录可用后）；T-120 需协作能力基本齐。

---

## Phase 7 — 打磨与演示（M5）

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-130 | XSS 消毒与上传/鉴权安全复查 | P0 | T-30、T-40、T-90 | done | `security-hardening` | NF-03、PRD §7；[`SECURITY.md`](./SECURITY.md) |
| T-131 | 性能与自动保存体验（大页、失败重试文案） | P1 | T-30 | **done** | `perf-autosave-ux` | NF-01/02 |
| T-132 | Docker Compose 演示环境一键起 + 种子数据 | P0 | T-82、T-23、T-30 | done | `demo-compose-seed` | M5、NF-06；`pnpm demo` / OPS §1.5 |
| T-133 | MVP 验收清单对表（G1–G6）与缺口关闭 | P0 | T-92、T-52、T-61、T-102、T-124 | done | `mvp-acceptance` | PRD §2.2；清单 [`MVP_ACCEPTANCE.md`](./MVP_ACCEPTANCE.md) |

---

## Phase 8 — 第 2 期 App Push（M6，不阻塞 MVP）

| ID | 任务 | P | Depends | 状态 | Change 建议 | PRD |
|---|---|---|---|---|---|---|
| T-200 | Push Token 注册/更新/注销 API（扩展 T-110 的 `push_devices` 与 `/push/devices`） | P0 | T-80、T-123、T-110 | ready | `push-device-tokens` | F-NTF-06 |
| T-201 | App Push 渠道适配器（APNs + Android） | P0 | T-200 | ready | `push-channel-adapters` | F-NTF-05、F-PUSH-01/02 |
| T-202 | 推送文案、深链、未授权降级 | P0 | T-201 | ready | `push-copy-deeplink` | F-PUSH-03/04/05 |
| T-203 | 偏好中 App Push 开关 + 免打扰/频控 | P1 | T-201、T-81 | ready | `push-prefs-dnd` | F-NTF-07/08 |
| T-204 | Capacitor Push 插件接入 | P0 | T-200、T-123 | ready | `capacitor-push-plugin` | F-MOB-03 |

---

## Phase 9 — 第 3 期（智能与第三方 IM，仅占位）

| ID | 任务 | P | Depends | 状态 | Change 建议 | 说明 |
|---|---|---|---|---|---|---|
| T-300 | 文档切片与向量问答 | P2 | T-30、T-60 | blocked | `kb-qa-rag` | 第 3 期 |
| T-301 | 企微/飞书/钉钉通知适配器 | P2 | T-80 | blocked | `notify-im-adapters` | F-NTF-09 |
| T-302 | 微信服务号/小程序订阅消息 | P2 | T-80 | blocked | `notify-wechat` | F-NTF-10；资质依赖 |
| T-303 | 实时共编（Yjs） | P2 | T-30 | blocked | `realtime-collab` | 第 2 期评估 |
| T-304 | Meilisearch 替换/增强搜索 | P2 | T-60 | blocked | `search-meilisearch` | 第 2 期评估 |

---

## 当前进度与主链（只用 T-##）

**已完成**：`T-00`–`T-03`，`T-10`–`T-13`，`T-20`–`T-25`，`T-30`–`T-36`，`T-40`–`T-41`，`T-50`–`T-53`，`T-60`–`T-62`，`T-70`，`T-80`–`T-83`，`T-90`–`T-94`，`T-100`–`T-103`，`T-110`，`T-120`–`T-124`，`T-130`–`T-133`。

**下一批（一次一个 Propose）**：

| 建议 | 任务号 | Change 建议 | Depends | 优先级 | 说明 |
|---|---|---|---|---|---|
| → P0 | **T-200** | `push-device-tokens` | T-80、T-123、T-110 | P0 | 二期 Push；复用 T-110 设备表与推送队列 |

**更远可并行**（仍写 Depends，勿另起序号）：一期任务已全部完成；二期 Push：`T-200`→。

严格建议：**一次只 Propose 一个 `T-##`**，对话里说「做 T-22」而不是「做第 6 步」。

---

## 依赖总览（简化，节点即 T-##）

```text
T-00(done)
  └─ T-01(done)
       └─ T-10(done)
            ├─ T-11(done)
            │    ├─ T-20(done) → T-21(done) → T-22(done) → T-23(done)
            │    │                              ├─ T-30(done) ←── T-40 → T-41
            │    │                              │     ├─ T-50 → T-51 → T-52
            │    │                              │     ├─ T-60 → T-61
            │    │                              │     └─ T-100 → T-101 → T-102
            │    │                              └─ T-90 → T-91 → T-92
            │    └─ T-80 → T-81 → T-82
            │              └─ T-83
            └─ T-122
                 └─ T-123 → T-124
                        └─ T-200+（二期 Push）
```

---

## 修订记录

| 版本 | 日期 | 说明 |
|---|---|---|
| v0.1 | 2026-11-25 | 初稿：按 PRD/选型拆任务并标依赖，供 OpenSpec 分模块推进 |
| v0.2 | 2026-11-26 | 统一编号口径：只用 `T-##`；去掉易混淆的 1/2/3 开工序号；T-20/T-21 已归档 |
| v0.3 | 2026-12-01 | 一期编辑器补齐：明确 T-33 常用块；新增 T-34 工具栏样式、T-35 表格；主链优先于 T-200 |
| v0.5 | 2026-12-03 | T-110 Web Push 完成；T-200 依赖补 T-110 |
| v0.4 | 2026-12-03 | **里程碑：一期全部完成**（T-12、T-13、T-24、T-25、T-53、T-62、T-93、T-94、T-103 及登录重定向加固）；新增 T-13；二期技术方案见 [TECH_DESIGN_PHASE2.md](./TECH_DESIGN_PHASE2.md)，其中建议新增的任务号（T-205–T-219）待评审后写入本表 |
