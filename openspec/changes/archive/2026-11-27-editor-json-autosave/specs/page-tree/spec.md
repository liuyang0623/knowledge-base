# Spec Delta

## MODIFIED Requirements

### Requirement: Navigate by selecting a page

系统 MUST 允许用户选中树/列表中的页面并在中央（桌面）或详情（移动）展示该页。对有写权限者，内容区 MUST 提供可编辑的 Tiptap 正文（见 `page-editor`）；对 viewer MUST 只读展示。MUST 继续支持 URL 深链与树选中态。（PRD F-PAG-02、F-EDT-01）

#### Scenario: Select page updates content pane

- **WHEN** 用户点击树中某页面
- **THEN** 内容区展示该页标题与正文编辑器（或只读正文），树中该项为选中态

#### Scenario: Deep link opens page

- **WHEN** 成员打开带页面 id 的工作区 URL
- **THEN** 系统选中并展示对应页面；页面不存在或已删则提示并回退到合理默认（如首个根页或空态）
