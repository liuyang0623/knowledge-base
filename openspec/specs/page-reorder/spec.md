# page-reorder Specification
## Purpose
允许空间内页面改父级并调整同级顺序（F-PAG-03）。
## Requirements
### Requirement: Move page to a new parent and position
系统 MUST 提供 `POST /pages/:id/move`，接受 `parentId`（可为 null 表示根级）与可选 `index`。仅 `editor|admin` MAY 调用。目标父级 MUST 属于同一空间且未软删。系统 MUST 在一个事务内重排目标父级下兄弟的 `sortOrder`，使页面出现在 `index` 位置；省略 `index` 时追加到末尾。（PRD F-PAG-03）
#### Scenario: Reorder among siblings
- **WHEN** editor 对同一父级下的页面 C 调用 move，`index` 为 0
- **THEN** 之后列出页面时 C 排在原兄弟之前，其余兄弟相对顺序不变
#### Scenario: Move under another parent
- **WHEN** editor 把页面 C 移动到同空间页面 P 下
- **THEN** C 的 `parentId` 为 P，且出现在 P 的子页列表中指定位置
#### Scenario: Move to root
- **WHEN** editor 以 `parentId: null` 移动一个子页
- **THEN** 该页成为根页
#### Scenario: Index out of range
- **WHEN** `index` 大于目标父级下其他子页数量，或为负数
- **THEN** 返回 400 `VALIDATION_ERROR`，页面不变
### Requirement: Reject cyclic and invalid moves
系统 MUST 拒绝把页面移动到自身或其任一后代之下，以及移动到其他空间或已软删的父级下，返回 400 `INVALID_PARENT`，页面树不变。
#### Scenario: Move into own descendant
- **WHEN** 页面 A 有子页 B，editor 请求把 A 移到 B 下
- **THEN** 返回 400 `INVALID_PARENT`，A、B 的 `parentId` 不变
#### Scenario: Move to parent in another space
- **WHEN** editor 请求把页面移到另一个空间的页面下
- **THEN** 返回 400 `INVALID_PARENT`
### Requirement: Enforce role on move
`viewer` 与非成员 MUST NOT 能移动页面；沿用空间权限错误（403/404）。Web MUST 对 `viewer` 隐藏移动入口。
#### Scenario: Viewer cannot move
- **WHEN** viewer 调用 `POST /pages/:id/move`
- **THEN** 返回 403，页面不变
### Requirement: Move does not create version or change links
仅 move 操作 MUST NOT 创建版本快照，也 MUST NOT 改写 `page_links`；`updatedById` MUST 更新。
#### Scenario: No snapshot on move
- **WHEN** editor 移动一个页面
- **THEN** 该页版本数量不变
### Requirement: Move pages from the tree UI
Web 页面树（桌面侧栏与移动列表）MUST 对 `editor|admin` 在每个页面行提供「⋯」入口，打开含「上移」「下移」「移动到…」的移动对话框。「移动到…」候选 MUST 排除自身及后代并包含「根级」。操作成功后 MUST 刷新树且保持当前选中页；失败 MUST 用 toast 提示。
#### Scenario: Move up and down
- **WHEN** editor 对非首项点击「上移」
- **THEN** 该页与上一个兄弟互换位置；首项的「上移」与末项的「下移」不可用
#### Scenario: Move-to dialog excludes descendants
- **WHEN** editor 对有子页的页面 A 打开「移动到…」
- **THEN** 候选列表不含 A 及 A 的后代
#### Scenario: Viewer sees no move entry
- **WHEN** viewer 浏览页面树
- **THEN** 不显示移动入口
