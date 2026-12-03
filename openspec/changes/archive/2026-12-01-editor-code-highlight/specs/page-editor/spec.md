# Spec Delta

## ADDED Requirements

### Requirement: Code block syntax highlighting

系统 MUST 对正文中的代码块按节点 `language`（或等价属性）做语法高亮渲染；编辑态与只读/`viewer` 均 MUST 着色。未设置语言或未知语言 MUST 回退为纯文本样式（plaintext），不得抛错或空白块。（PRD F-EDT-10、F-EDT-01）

#### Scenario: Highlighted javascript block

- **WHEN** 页面含 `language` 为 javascript（或 ts/js 别名映射后）的代码块
- **THEN** 渲染结果对关键词/字符串等应用高亮样式（可辨认 token 类，非纯等宽灰字）

#### Scenario: Missing language falls back

- **WHEN** 旧文档代码块无 `language` 属性
- **THEN** 仍以代码块展示且不报错（plaintext）

#### Scenario: Viewer sees highlight

- **WHEN** viewer 打开含已标注语言的代码块页面
- **THEN** 代码块仍高亮，且无语言编辑控件

### Requirement: Code language selection for writers

对可编辑页面（`editor`/`admin`），每个代码块 MUST 在块内提供语言选择控件（如右上角下拉；白名单主流语言，至少含：plaintext、javascript、typescript、json、bash/shell、python、go、java、sql、html、css、yaml、markdown、rust 中的大多数）。更改语言 MUST 写入该块 `contentJson` 属性并进入既有自动保存路径。只读/`viewer` MUST NOT 展示可编辑的语言选择控件（可显示只读语言标签）。（PRD F-EDT-10）

#### Scenario: Change language persists

- **WHEN** editor/admin 将代码块语言改为 python 并触发自动保存
- **THEN** 随后加载该页时该块仍为 python 且高亮

#### Scenario: Unsupported id treated as plaintext

- **WHEN** `language` 值为白名单外字符串
- **THEN** 按 plaintext 渲染，不崩溃

### Requirement: Highlight theme follows color scheme

代码高亮样式 MUST 在浅色与深色主题下均可读（对比度可辨），并与产品 token / `.kb-prose` 协调。（PRD F-EDT-10；UI_LAYOUT）

#### Scenario: Dark mode readable

- **WHEN** 用户切换深色模式查看高亮代码块
- **THEN** 文本与背景仍可辨认（非浅色主题残留导致不可读）
