# Spec Delta

## ADDED Requirements

### Requirement: Slash command menu inserts basic blocks

对可编辑页面（`editor`/`admin`），系统 MUST 支持在正文输入 `/` 后展示 Slash 命令菜单（可键盘上下选择与 Enter 确认，可 Esc 关闭）。菜单 MUST 至少能插入或切换为：标题 1–3、无序列表、有序列表、待办列表、代码块、引用、分割线。选择一项后 MUST 将对应块写入文档（替换触发用的 `/` 查询文本），且变更进入既有自动保存路径。只读/`viewer` MUST NOT 展示该菜单。（PRD F-EDT-02、F-EDT-01）

#### Scenario: Open slash menu with slash

- **WHEN** editor/admin 在可编辑正文输入 `/`
- **THEN** 出现 Slash 菜单且列出至少上述常用块命令

#### Scenario: Insert bullet list via slash

- **WHEN** 用户在 Slash 菜单选择无序列表并确认
- **THEN** 文档中出现无序列表块（或当前块转为列表），触发用的 `/…` 被清除

#### Scenario: Insert code block via slash

- **WHEN** 用户选择代码块并确认
- **THEN** 文档中出现代码块节点

#### Scenario: Filter slash commands

- **WHEN** 用户在 `/` 后继续输入过滤词（如「待办」或 `todo`）
- **THEN** 菜单仅显示匹配项（或合理模糊匹配）

#### Scenario: Viewer has no slash menu

- **WHEN** viewer 或只读模式打开页面并输入 `/`
- **THEN** 不出现 Slash 插入菜单

### Requirement: Slash may offer existing insert affordances

Slash 菜单 MAY 提供「图片」「页面链接」等已有能力入口：选择后 MUST 触发与工具栏/既有快捷方式等价的行为（如打开文件选择或 `[[` suggestion），不得发明第二套上传/鉴权路径。（PRD F-EDT-02、F-EDT-03/05）

#### Scenario: Slash page link delegates

- **WHEN** 用户在 Slash 中选择页面链接
- **THEN** 进入与现有页面链接插入等价的流程（如触发 `[[` 选择器）
