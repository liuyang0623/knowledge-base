# mobile-shell Specification

## Purpose

在 `<md` 断点提供与桌面同一工作区数据源的移动浏览壳：页面列表、空间搜索、详情阅读/编辑入口，以及评论/反向链接/版本工具 Sheet。（PRD F-MOB-01、UI_LAYOUT）

## Requirements

### Requirement: Live page list and detail

移动壳 MUST 使用工作区真数据（空间页树 / 当前页详情），MUST NOT 依赖演示假数据。用户从列表选择页面 MUST 进入详情并展示该页标题与正文；无页面时 MUST 有 muted 空态。可编辑角色 MUST 能从列表新建根页并进入详情（沿用既有创建能力）。（PRD F-MOB-01）

#### Scenario: Open page from list

- **WHEN** 成员在移动列表点击某页
- **THEN** 进入详情视图并显示该页内容

#### Scenario: Empty space

- **WHEN** 空间无页面
- **THEN** 列表区显示 muted 空态（非红色错误段）

### Requirement: Space search on list

移动列表顶搜索 MUST 在非空查询时使用空间搜索 API 展示命中；选择命中 MUST 进入该页详情；空查询 MUST 恢复页树列表。失败 toast。（PRD F-MOB-01、F-SRH-01）

#### Scenario: Search hit opens detail

- **WHEN** 用户搜索并点击命中项
- **THEN** 进入该页详情视图

### Requirement: Tool sheet for comments, backlinks, versions

详情底栏 MUST 提供评论、反向链接、版本入口；打开后 MUST 以底部 Sheet（或等价）展示与桌面右栏同能力的真数据面板。加载失败 MUST toast，禁止正文红字错误段。（PRD F-MOB-01；评论/链接/版本既有规格）

#### Scenario: Open comments sheet

- **WHEN** 用户在详情点「评论」
- **THEN** Sheet 展示当前页真实评论线程（可交互范围与角色一致）

#### Scenario: Open versions sheet

- **WHEN** 用户在详情点「版本」
- **THEN** Sheet 展示真实版本列表并可预览（及角色允许时的回滚入口）

### Requirement: Detail view syncs with selection and URL

当工作区已选中页面（含 URL `?page=` 异步解析成功）时，移动壳 MUST 进入或保持详情视图。用户返回列表 MUST 显示列表 UI；再次进入详情 MUST 仍对应当前选中页（除非选中已清空）。选中页被清除或不存在时 MUST NOT 卡在空白详情无出路。（PRD F-MOB-01、UI_LAYOUT）

#### Scenario: Deep link opens detail

- **WHEN** 成员在移动断点打开带有效 `?page=` 的工作区 URL 且页面加载成功
- **THEN** 显示该页详情而非仅停留在列表

#### Scenario: Back to list

- **WHEN** 用户在详情点返回「页面」
- **THEN** 看到列表（或搜索）视图且可再次选择页面

### Requirement: Mobile light edit for writers

在 `<md` 移动壳详情中，对空间角色为 `editor`/`admin` 的用户，系统 MUST 允许轻编辑：至少可改页面标题与正文基础文本/块，并走既有自动保存与失败重试反馈。MUST NOT 要求打开桌面壳才能完成上述轻量修改。`viewer` MUST 保持只读（无标题输入与写操作控件）。（PRD F-MOB-02）

#### Scenario: Editor changes title on mobile

- **WHEN** editor/admin 在移动详情修改标题并等待防抖保存
- **THEN** 标题持久化成功且状态区出现已保存类反馈（或等价）

#### Scenario: Editor edits body on mobile

- **WHEN** editor/admin 在移动详情修改正文并停止输入超过防抖间隔
- **THEN** `contentJson` 经自动保存写入服务端

#### Scenario: Viewer remains read-only on mobile

- **WHEN** viewer 打开移动详情
- **THEN** 无法编辑标题/正文；无保存/重试写控件

### Requirement: Deep-edit guidance toward desktop

移动轻编辑路径 MUST 向可编辑用户提供非阻断提示：完整/复杂编辑可在桌面完成（文案可本地化）。MUST NOT 因该提示阻止标题或正文轻编辑。（PRD F-MOB-02）

#### Scenario: Writer sees desktop hint

- **WHEN** editor/admin 处于移动详情且可编辑
- **THEN** 可见引导桌面完整编辑的说明（muted 信息条或等价），且仍可继续轻编辑

### Requirement: Touch-friendly light-edit chrome

移动详情轻编辑主路径 MUST 保证标题输入与保存状态在常规竖屏下可见可点；高级插入（如页面链接/图片）若保留，MUST 不阻挡基础编辑，或收入次要入口。破坏性确认仍用 `ConfirmDialog`；反馈用 toast。（PRD F-MOB-02；WEB_UI）

#### Scenario: Status and title reachable

- **WHEN** editor/admin 打开可编辑移动详情
- **THEN** 能看到并操作标题字段，且保存状态（或失败重试）不依赖桌面 RightRail
