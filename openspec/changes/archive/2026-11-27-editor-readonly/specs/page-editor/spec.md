# Spec Delta

## MODIFIED Requirements

### Requirement: Viewer cannot persist edits

系统 MUST NOT 让 `viewer` 成功将正文或标题写入服务端。工作区对 viewer MUST：

1. 以只读方式渲染正文（不可编辑的编辑器或等价只读视图）；
2. 展示**明确只读说明**（不仅是微弱旁注），说明当前为查看权限；
3. **不展示**标题编辑框、保存中/重试等写操作控件；
4. 桌面与移动工作区行为一致。

API 层 MUST 继续拒绝 viewer 的页面写请求（403）。（PRD F-EDT-07）

#### Scenario: Viewer opens page

- **WHEN** viewer 打开工作区页面
- **THEN** 正文只读；界面有明确只读提示；无标题输入与保存/重试控件；API 拒绝其 PATCH（403）

#### Scenario: Viewer sees role affordance

- **WHEN** viewer 处于空间工作区
- **THEN** 能感知自己是查看者（例如角色徽章或横幅文案），而非误以为可编辑

#### Scenario: Editor still editable

- **WHEN** editor/admin 打开同一页面
- **THEN** 仍可编辑标题与正文并自动保存（不被只读 UI 误伤）
