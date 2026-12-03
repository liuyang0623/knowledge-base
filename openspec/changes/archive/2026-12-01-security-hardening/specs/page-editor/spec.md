# Spec Delta

## ADDED Requirements

### Requirement: External link protocols are restricted

编辑器中的外链（TipTap Link 或等价）MUST 仅允许安全协议（至少 `http` 与 `https`）。MUST NOT 接受 `javascript:`（及同类可执行协议）作为可点击 `href`。（PRD §7 XSS；NF-03）

#### Scenario: javascript URL rejected or neutralized

- **WHEN** 用户尝试将链接设为 `javascript:alert(1)`（粘贴或 API 设置 attrs）
- **THEN** 编辑器不产生可执行的 `javascript:` 链接（拒绝、剥离或改写为安全值）

#### Scenario: https link allowed

- **WHEN** 用户插入 `https://example.com` 链接
- **THEN** 链接可正常保存并在只读/编辑视图中作为 https 外链使用
