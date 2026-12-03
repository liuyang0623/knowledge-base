# Spec Delta

## ADDED Requirements

### Requirement: Markdown block shortcuts for writers

对可编辑页面（`editor`/`admin`），系统 MUST 支持在空段落（或行首适用上下文）通过 Markdown 式输入并确认（通常为空格或回车，依规则）将当前块切换为对应类型。至少覆盖：

- 标题：行首 `# ` / `## ` / `### ` → heading 1–3
- 无序列表：行首 `- ` 或 `* `
- 有序列表：行首 `1. `（或等价数字+`.`）
- 待办：行首 `- [ ] ` / `- [x] `（或产品已采用的 TipTap TaskItem 等价触发）
- 引用：行首 `> `
- 分割线：行首 `---` 或 `***`（适用规则触发后）
- 代码块：行首围栏 `` ``` ``（可带语言标识）

操作结果 MUST 进入既有自动保存路径。只读/`viewer` MUST NOT 因输入触发这些写规则。（PRD F-EDT-06、F-EDT-01）

#### Scenario: Hash space makes heading

- **WHEN** editor/admin 在空段落输入 `## `（含尾随空格）
- **THEN** 当前块变为标题 2

#### Scenario: Dash space makes bullet list

- **WHEN** editor/admin 在空段落输入 `- `
- **THEN** 当前块变为无序列表项

#### Scenario: Viewer typing does not transform

- **WHEN** viewer 只读打开页面
- **THEN** 无法通过 Markdown 快捷将内容改写为新块（编辑器不可编辑）

### Requirement: Fenced code shortcut sets language

当用户以带语言标识的围栏触发代码块（如 `` ```js `` 或 `` ```python `` 后按规则完成触发）时，系统 MUST 将代码块 `language` 设为经白名单规范化后的值（复用 T-36 `normalizeCodeLanguage`）；无语言或未知标识 MUST 回退 `plaintext`。（PRD F-EDT-06、F-EDT-10）

#### Scenario: Fence with js becomes javascript

- **WHEN** editor/admin 用 `` ```js `` 快捷创建代码块
- **THEN** 该块 `language` 为 `javascript`（或规范化等价），并进入高亮路径

#### Scenario: Fence without language is plaintext

- **WHEN** editor/admin 用裸 `` ``` `` 创建代码块
- **THEN** `language` 为 `plaintext` 或不影响渲染的等价默认
