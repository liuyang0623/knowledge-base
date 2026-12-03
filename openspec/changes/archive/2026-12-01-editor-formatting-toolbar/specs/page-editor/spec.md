# Spec Delta

## ADDED Requirements

### Requirement: Formatting toolbar for writers

对可编辑页面（`editor`/`admin`），系统 MUST 在编辑区提供常驻格式工具栏（桌面完整；移动轻编辑可精简但仍可用）。工具栏 MUST 至少支持切换或应用：粗体、斜体、有序/无序列表、待办列表，以及标题层级或代码块/引用中的至少两类块级操作。按钮 MUST 在适用时显示激活态（反映当前选区/光标块）。操作结果 MUST 进入既有自动保存路径。只读/`viewer` MUST NOT 展示写操作工具栏。（PRD F-EDT-08、F-EDT-01）

#### Scenario: Toggle bold from toolbar

- **WHEN** editor/admin 选中文本并点击工具栏粗体
- **THEN** 选区应用或取消粗体，且控件反映激活态

#### Scenario: Toggle bullet list from toolbar

- **WHEN** editor/admin 点击工具栏无序列表
- **THEN** 当前块切换为无序列表（或退出列表）

#### Scenario: Viewer has no formatting toolbar

- **WHEN** viewer 打开页面
- **THEN** 不出现格式写操作工具栏

### Requirement: Toolbar groups link and image inserts

桌面可编辑工具栏 MUST 将「页面链接」「图片」与格式控件同栏呈现（可分组），作为主插入入口之一；行为 MUST 与既有上传/`[[` 流程等价，不得另起鉴权路径。（PRD F-EDT-08、F-EDT-03/05）

#### Scenario: Image from toolbar

- **WHEN** editor/admin 点击工具栏图片并完成合法上传
- **THEN** 文档插入图片节点并进入自动保存

### Requirement: Toolbar visual affordance

格式工具栏 MUST 具备可辨认的分组与激活/禁用态（不仅是裸文字链），视觉与产品 token 一致；不得依赖难以点击的过小热区（桌面建议 ≥32px 控件高度）。（PRD F-EDT-08；UI_LAYOUT）

#### Scenario: Active state visible

- **WHEN** 光标位于已加粗文本内
- **THEN** 粗体控件呈激活样式
