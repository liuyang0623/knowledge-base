# Spec Delta

## ADDED Requirements

### Requirement: Table blocks in page body

系统 MUST 支持在页面正文中以 TipTap JSON 表示的表格块（含行/单元格；可含表头行）。表格内容 MUST 随 `contentJson` 持久化并进入既有自动保存路径。编辑态与只读/`viewer` MUST 都能渲染表格结构。（PRD F-EDT-09、F-EDT-01）

#### Scenario: Inserted table persists

- **WHEN** editor/admin 插入表格并编辑某单元格后自动保存成功
- **THEN** 重新打开该页仍显示该表格与单元格文本

#### Scenario: Viewer can read table

- **WHEN** viewer 打开含表格的页面
- **THEN** 表格可见可读；无插入或增删行列入口

### Requirement: Insert table via Slash or toolbar

对可编辑页面，系统 MUST 提供至少一种主路径插入表格：Slash 命令「表格」（或等价），且桌面格式工具栏 MUST 提供表格插入控件。插入 MUST 产生带默认尺寸的可用表格（建议不少于 2×2，默认可为 3×3）。`viewer` MUST NOT 看到这些写入口。（PRD F-EDT-09、F-EDT-02、F-EDT-08）

#### Scenario: Slash inserts table

- **WHEN** editor/admin 在 Slash 中选择表格并确认
- **THEN** 文档出现表格节点

#### Scenario: Toolbar inserts table

- **WHEN** editor/admin 点击工具栏表格
- **THEN** 文档出现表格节点

### Requirement: Add and delete table rows and columns

对可编辑页面，当选区位于表格内时，系统 MUST 允许增加与删除行、增加与删除列（至少各一种可达操作；删除时不得使表格结构非法到无法编辑，如保留至少一行一列或产品约定的最小表）。操作结果 MUST 进入自动保存路径。（PRD F-EDT-09）

#### Scenario: Add row inside table

- **WHEN** editor/admin 在表格内触发「增加行」
- **THEN** 表格行数增加且可继续编辑新单元格

#### Scenario: Delete column inside table

- **WHEN** editor/admin 在表格内触发「删除列」且表宽允许
- **THEN** 对应列被移除，其余单元格仍可编辑
