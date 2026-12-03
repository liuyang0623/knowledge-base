# page-tree Specification

## Purpose

在已选空间内用真页面数据展示树形导航并打开页面：桌面侧栏树 + 中央区，移动列表→详情；支持新建入口与深链，替换 demo 数据（F-PAG-02）。

## Requirements

### Requirement: Show page tree from live space data

系统 MUST 在成员进入某空间工作区后，用该空间未软删页面列表按父子关系展示树（或移动端缩进列表）。非成员 MUST NOT 看到该空间页面树。加载失败 MUST 以 toast 提示，不得在正文插红色错误段落。（PRD F-PAG-02；WEB_UI toast 约定）

#### Scenario: Member sees hierarchical pages

- **WHEN** 空间成员打开该空间工作区且存在多层页面
- **THEN** 界面按父子层级展示页面标题，可区分根页与子页

#### Scenario: Empty space

- **WHEN** 空间尚无页面
- **THEN** 树/列表为空态，并提供创建入口（对有写权限者）

### Requirement: Navigate by selecting a page

系统 MUST 允许用户选中树/列表中的页面并在中央（桌面）或详情（移动）展示该页。对有写权限者，内容区 MUST 提供可编辑的 Tiptap 正文（见 `page-editor`）；对 viewer MUST 只读展示。MUST 继续支持 URL 深链与树选中态。（PRD F-PAG-02、F-EDT-01）

#### Scenario: Select page updates content pane

- **WHEN** 用户点击树中某页面
- **THEN** 内容区展示该页标题与正文编辑器（或只读正文），树中该项为选中态

#### Scenario: Deep link opens page

- **WHEN** 成员打开带页面 id 的工作区 URL
- **THEN** 系统选中并展示对应页面；页面不存在或已删则提示并回退到合理默认（如首个根页或空态）

### Requirement: Create page from workspace

系统 MUST 允许 `editor|admin` 从工作区新建页面（至少支持新建根页）；创建成功后 MUST 刷新树并选中新页。`viewer` MUST NOT 看到可用的新建写操作，或操作被拒绝并以 toast 提示。（PRD F-PAG-01、F-PAG-02）

#### Scenario: Editor creates root page

- **WHEN** editor/admin 在工作区触发新建并提交合法标题
- **THEN** 系统创建页面、树出现新节点且内容区打开该页

#### Scenario: Viewer cannot create from tree

- **WHEN** viewer 处于工作区
- **THEN** 新建入口不可用或创建被拒绝

### Requirement: Desktop and mobile shells share live data

系统 MUST 在 `md+` 桌面三栏壳与 `<md` 移动列表→详情壳上均使用同一空间的真页面数据；不得在该工作区路径继续以静态 `demoPages` 作为唯一数据源。（PRD F-PAG-02、UI_LAYOUT）

#### Scenario: Mobile list opens detail

- **WHEN** 移动端用户从列表点选某页
- **THEN** 进入详情视图并显示该页标题与元信息

#### Scenario: Unauthenticated redirected

- **WHEN** 未登录用户访问工作区 URL
- **THEN** 跳转登录并带上返回目标
