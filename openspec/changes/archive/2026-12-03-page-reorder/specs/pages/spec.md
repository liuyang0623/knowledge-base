# Spec Delta
## MODIFIED Requirements
### Requirement: Update page metadata and status
系统 MUST 允许 `editor|admin` 更新标题、父级、`draft|published` 状态，以及可选 `contentJson`。更新 MUST 刷新 `updatedBy` 与 `updatedAt`。改父级时父页约束同创建，并且 MUST 拒绝把页面移到自身或其后代之下（400 `INVALID_PARENT`）。`viewer` MUST NOT 更新成功。当更新包含 `contentJson`，或将状态变为 `published` 时，系统 MUST 按 `page-versions` 能力写入版本快照。（PRD F-PAG-05、F-PAG-06、F-VER-01）
#### Scenario: Publish page
- **WHEN** editor 将状态改为 `published`
- **THEN** 系统保存状态并更新更新人/时间，且产生对应版本快照
#### Scenario: Viewer cannot update
- **WHEN** viewer 请求更新
- **THEN** 系统拒绝（403）
#### Scenario: Content update creates snapshot
- **WHEN** editor 提交含 `contentJson` 的更新且成功
- **THEN** 页面更新成功且存在对应版本快照行
#### Scenario: PATCH into descendant is rejected
- **WHEN** editor 通过 PATCH 把页面 A 的 `parentId` 设为 A 的子页 B
- **THEN** 返回 400 `INVALID_PARENT`，A 的 `parentId` 不变
