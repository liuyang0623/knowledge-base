# Spec Delta: mobile-shell

## Purpose

在 `<md` 断点提供与桌面同一工作区数据源的移动浏览壳：页面列表、空间搜索、详情阅读/编辑入口，以及评论/反向链接/版本工具 Sheet。（PRD F-MOB-01、UI_LAYOUT）

## ADDED Requirements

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
