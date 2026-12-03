# Spec Delta: page-versions

## ADDED Requirements

### Requirement: List page versions

空间成员 MUST 能按时间倒序列出某页的版本快照摘要：至少含版本 id、`createdAt`、操作者展示名（或等价）、标题快照；可不返回完整 `contentJson`。未登录 MUST 401；非空间成员 MUST 失败（404 防枚举，与页面读约定一致）。无版本时 MUST 返回空列表。（PRD F-VER-02）

#### Scenario: Member lists newest first

- **WHEN** 页面有多条版本且成员请求列表
- **THEN** 按 `createdAt` 降序返回摘要项，含操作者信息

#### Scenario: Outsider cannot list

- **WHEN** 非成员请求该页版本列表
- **THEN** 请求失败且不泄露版本内容

#### Scenario: Empty list

- **WHEN** 页面尚无版本行
- **THEN** 返回空数组（200）

### Requirement: Read-only version preview

空间成员 MUST 能按版本 id 获取单条快照详情（含当时 `title` 与完整 `contentJson`）以便只读预览。版本不属于该页或不存在 MUST 404。Web MUST 在版本面板提供预览入口；预览为只读，MUST NOT 在本能力内写回正文。加载失败 MUST toast。（PRD F-VER-03）

#### Scenario: Member previews version

- **WHEN** 成员打开某版本预览
- **THEN** 可见该快照标题与正文内容（只读）

#### Scenario: Wrong page or missing version

- **WHEN** versionId 不存在或不属于该 pageId
- **THEN** 返回 404

### Requirement: Versions panel UI

桌面 RightRail「版本」与移动 Sheet「版本」MUST 展示当前选中页的真实版本列表（时间、操作者、摘要/标题）；无选中页或空列表 MUST 有 muted 提示。点击一项 MUST 打开只读预览。失败 toast，禁止正文红字错误段。（PRD F-VER-02/03、UI_LAYOUT）

#### Scenario: Open versions tab shows list

- **WHEN** 用户在工作区选中有版本的页面并打开版本 Tab
- **THEN** 看到按时间倒序的版本条目

#### Scenario: Preview from list

- **WHEN** 用户点击列表中的某一版本
- **THEN** 打开只读预览且不可编辑保存该历史正文
