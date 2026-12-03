# Spec Delta
## ADDED Requirements
### Requirement: Warn about inbound links before delete
Web 在删除页面的确认弹窗中 MUST 查询该页反向链接（`GET /pages/:id/backlinks`）。若存在入链，MUST 在弹窗中说明「N 个页面链接到此页，删除后这些链接将显示为断链」；无入链时 MUST 保持原有文案。查询失败 MUST NOT 阻止删除（退回原有文案）。（PRD F-LNK-03）
#### Scenario: Page with backlinks
- **WHEN** editor 对被 2 个页面链接的页面点击删除
- **THEN** 确认弹窗提示 2 个页面链接到此页，删除后显示为断链
#### Scenario: Page without backlinks
- **WHEN** editor 删除一个没有入链的页面
- **THEN** 确认弹窗为原有文案，不出现断链提示
#### Scenario: Backlinks lookup fails
- **WHEN** 查询反向链接失败
- **THEN** 弹窗使用原有文案，删除仍可进行
