# UI 主界面方向与布局骨架

| 项 | 内容 |
|---|---|
| 日期 | 2026-11-25 |
| Superdesign 项目 | Knowledge Base Main UI |
| Canvas | https://superdesign.dev/teams/031bee54-b92f-4975-8d15-af8131723b04/projects/42f86c40-fd41-4fea-8ca3-ee2c5e9ad011?live=1 |
| Design system | `.superdesign/design-system.md` |

## Superdesign 草稿（请选一）

| 方向 | 预览 | 特征 |
|---|---|---|
| A 标准三栏 | https://p.superdesign.dev/draft/d9973287-01fe-4ddd-9d43-e98f0a2f2fe5 | 左树 + 编辑器 + 右栏（评论/反向链接/版本） |
| B 高密度 | https://p.superdesign.dev/draft/594f07b1-ae71-4ff2-860d-9d523c1243c4 | 更窄侧栏、更紧排版 |
| C 阅读优先 | https://p.superdesign.dev/draft/32513a4c-7bc7-4ea8-b588-cead58f2ea22 | 右栏收成图标条、编辑区更宽 |

**落地结论**：**A 与 C 合并实现**——同一套三栏壳；右侧面板展开 = A，收起为图标条 = C（阅读模式）。不再做成两套页面。  
B（高密度）暂不单独做，除非后续真有重度用户诉求。

## 视觉方向（Apple 工具感）

- 参考：macOS Notes / Finder 侧栏 / 系统设置——不是苹果官网营销页
- 唯一强调色：**System Blue `#007AFF`**
- 窗口灰 `#F5F5F7` + 白编辑区 + 发丝分割线
- 字体：`-apple-system` / SF Pro 栈；正文约 17px
- 圆角搜索框、侧栏选中淡蓝底、轻 blur
- 详见 `.superdesign/design-system.md`
- Superdesign 苹果向草稿：https://p.superdesign.dev/draft/0f15d8e7-a060-4823-829c-c75b57b89b6f
- 已实现：侧栏毛玻璃（`kb-glass`）、右栏分段控件（`kb-segmented`）、浅/深色切换（顶栏月亮/太阳）

### Superdesign 手机稿（同一项目画布）

| 屏 | 预览 |
|---|---|
| 页面列表 | https://p.superdesign.dev/draft/04e091f3-f5ee-4e68-ba9a-82dfdf88dc04 |
| 文档详情 | https://p.superdesign.dev/draft/18c741dd-1604-45e4-8ea7-fd9e6baedae7 |
| 工具 Sheet | https://p.superdesign.dev/draft/51c1852c-9fcd-4e5a-8ddd-019ad559a6e5 |

画布：https://superdesign.dev/teams/031bee54-b92f-4975-8d15-af8131723b04/projects/42f86c40-fd41-4fea-8ca3-ee2c5e9ad011?live=1

## shadcn 骨架结构（`apps/web`）

桌面 `md+`（`AppShell`）：

```text
TopBar
├── PageTree (left)
├── EditorPane (center)
└── RightRail (right, collapsible)  ← 展开=A / 收起=C
```

手机 `<md`（`MobileShell`，T-120 / F-MOB-01；轻编辑 T-121 / F-MOB-02）：

```text
列表：空间标题 + 搜索（空间 API，T-61）+ 页面树 + 新建（可编辑角色）
详情：返回 + 真文档（PageBodyEditor compact + lightEdit）+ 底栏（评论/链接/版本）
工具：底部 Sheet + 分段控件 → CommentsPanel / BacklinksPanel / VersionsPanel（与右栏同能力）
```

- 数据：仅 workspace 真数据，无演示假数据。
- 导航：`activePageId` / `?page=` 出现或变更时进入详情；返回「页面」只切回列表、不清选中；选中清空时回列表。
- **轻编辑（T-121）**：`editor`/`admin` 可在详情改标题与正文（自动保存）；muted 提示「完整编辑建议在桌面」；精简格式工具栏（粗斜体/列表/待办 + 链接/图片）。`viewer` 只读。
- **Slash（T-33）**：可编辑正文输入 `/` 打开命令菜单（标题/列表/待办/代码块/引用/分割线/表格；可委托图片、`[[` 页面链接）。
- **格式工具栏（T-34 / F-EDT-08）**：可编辑页**吸顶**毛玻璃工具条（`sticky top`；粗斜体、标题 2/3、列表/待办、代码块/引用/表格；分组后页面链接与图片；表内显示增删行/列）。激活态淡蓝；`viewer`/只读不展示。移动 `lightEdit` 为精简版。
- **代码高亮（T-36 / F-EDT-10）**：代码块按 `language` 语法着色（白名单语言）；每个代码块右上角语言选择；只读/`viewer` 仍着色，仅显示语言标签不可改。
- **Markdown 快捷（T-32 / F-EDT-06）**：可编辑空段落行首 `#`/`##`/`###`、`-`/`*`、`1.`、`>`、`` ``` `` / `` ```lang ``、`---`，以及 `[ ]`/`[x]` 待办等 InputRule；围栏语言经白名单规范化。`viewer` 不可编辑故不触发。
- **表格（T-35 / F-EDT-09）**：Slash / 桌面工具栏插入默认 3×3（含表头）；光标在表内时工具栏显示增删行/列；只读可渲染。移动 `lightEdit` 可用 Slash 插入。
- RightRail / 移动 Sheet「评论」已解决（T-94 / F-CMT-03）：线程头部「解决」/「重新打开」（根作者或 editor/admin）；已解决线程默认隐藏，顶部「已解决 N 条 · 显示/隐藏」；显示时虚线弱化并标注「已解决 · 解决人 · 时间」；全部已解决时显示「没有未解决的评论」。
- RightRail / 移动 Sheet「版本」：列表 + 只读预览（T-101）；可编辑角色可回滚（ConfirmDialog，T-102）；失败 toast。

桌面顶栏搜索框在工作区内调用同一搜索 API，结果下拉点击打开页。

顶栏铃铛（桌面 + 移动列表/详情）：真实未读角标与通知面板（T-83）；无硬编码「2」。
顶栏/移动头像菜单：`UserMenu` — 登录用户显示头像、个人资料、通知设置 + 登出；未登录显示登录；桌面与移动统一入口。

头像（T-12 / T-13）：头像菜单、资料页、评论作者（根与回复）、评论与正文 `@` 候选、版本列表作者、成员管理页显示头像（`UserAvatar`）；无头像或加载失败显示昵称首字母。通知、首页、搜索结果不显示头像。

入口：`/` 为工作区首页（T-25）；`/spaces/[id]` 工作区按断点切换 `AppShell` / `MobileShell`；`/spaces` 为空间管理（新建/重命名/归档）。同一套苹果风 token / 毛玻璃 / 深浅色。

首页 `/`（T-25 / `workspace-home`，PRD §6 简化版）：

```text
页头：首页 + 铃铛 + 头像菜单
md+ 两列：
├── 左：最近编辑（≤10）/ 我参与评论的（≤10）
└── 右：未读通知（未读数 + ≤5 条，点击标已读并跳转）/ 我的空间（+「管理空间」→ /spaces）/ 设置（通知偏好）
<md：按上述顺序单列
```

- 页面项：标题 + 「空间名 · 相对时间」，点击 `/spaces/{spaceId}?page={id}`；各模块独立空态；失败 toast。
- 返回首页：桌面顶栏「Knowledge」；移动列表页头面包屑「首页 / 空间」。

交互与组件工程约定（禁止原生 `confirm`/`alert`、使用 `ConfirmDialog` 等）见 [WEB_UI.md](./WEB_UI.md)。
