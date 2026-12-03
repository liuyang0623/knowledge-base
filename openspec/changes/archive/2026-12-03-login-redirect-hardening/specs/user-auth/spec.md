# Spec Delta
## ADDED Requirements
### Requirement: Post-login redirect stays on site
登录成功后，系统 MUST 只跳转到与当前站点同源的地址。`next` 参数 MUST 按当前站点解析为完整 URL，仅当解析结果与当前站点同源时才使用其路径、查询与锚点部分；缺失、无法解析或不同源时 MUST 跳转到 `/`。（NF-03；PRD §7）
#### Scenario: Site path is kept
- **WHEN** 用户访问 `/login?next=/spaces/abc?page=1` 并登录成功
- **THEN** 跳转到 `/spaces/abc?page=1`
#### Scenario: Protocol-relative URL rejected
- **WHEN** `next` 为 `//evil.com/x`
- **THEN** 登录后跳转到 `/`
#### Scenario: Backslash and whitespace tricks rejected
- **WHEN** `next` 为 `/\evil.com` 或含制表符/换行的 `/\t/evil.com`
- **THEN** 登录后跳转到 `/`
#### Scenario: Absolute and script URLs rejected
- **WHEN** `next` 为 `https://evil.com` 或 `javascript:alert(1)`
- **THEN** 登录后跳转到 `/`
#### Scenario: Bare host-like text stays on site
- **WHEN** `next` 为 `evil.com`（无协议、无前导斜杠）
- **THEN** 按站内相对路径处理，跳转到同源的 `/evil.com`，不离开站点
#### Scenario: Missing next
- **WHEN** 登录 URL 不带 `next`
- **THEN** 登录后跳转到 `/`
