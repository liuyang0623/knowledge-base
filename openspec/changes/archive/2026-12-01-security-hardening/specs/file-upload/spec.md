# Spec Delta

## MODIFIED Requirements

### Requirement: Upload completion recorded

系统 MUST 在客户端直传成功后，通过确认接口（或等价机制）将元数据标记为可用，并校验对象存在且声明的大小与对象一致；当存储 HEAD 返回 Content-Type 时，MUST 与登记的 MIME 一致（忽略大小写与多余参数时可比对 type/subtype），不一致 MUST 拒绝并不得标为可用。未确认的残留申请不得被当作可引用资源用于编辑器（T-41）。（PRD §7；TECH §4.4）

#### Scenario: Complete after PUT

- **WHEN** 持有有效上传上下文的 editor/admin 在 PUT 成功后调用完成接口，且对象存在、大小与 MIME（若可得）匹配
- **THEN** 文件记录变为可用，后续成员可读

#### Scenario: Complete rejects MIME mismatch when head provides type

- **WHEN** 完成确认时存储 HEAD 报告的 Content-Type 主类型与登记 `mimeType` 不一致
- **THEN** 系统返回 400 类错误，文件不得变为 `ready`
