# Spec Delta

## ADDED Requirements

### Requirement: Coalesce edits during in-flight autosave

系统 MUST 在自动保存请求进行中时，将期间产生的标题/正文变更合并到待写补丁；当前请求结束后 MUST 再发送合并后的最新内容，不得因「保存中」而丢弃用户编辑。（PRD F-EDT-04、NF-02）

#### Scenario: Type while save in flight

- **WHEN** 一次自动保存尚未返回且用户继续编辑
- **THEN** 进行中的请求结束后，系统仍会用最新合并内容再发起保存（或等价保证最终一致），用户编辑不静默丢失

### Requirement: Large page remains interactive on open

对常规体量页面（约 &lt;200 个顶层/可见块，对照 NF-01），系统 MUST 在打开工作区页面后保持编辑器可交互（可聚焦输入、滚动），不得出现长时间无响应的整页卡死。本需求以人工/清单验证为主，不强制自动化性能基准门禁。（PRD NF-01）

#### Scenario: Open near-200-block page

- **WHEN** editor/admin 打开约百余块量级的已有页面
- **THEN** 页面可滚动，编辑器可获得焦点并输入；保存状态控件仍可用

## MODIFIED Requirements

### Requirement: Visible save failure and retry

系统 MUST 在自动保存失败时给出可见提示（toast 与/或保存状态区），文案 MUST 明确失败且可重试（例如「保存失败，可重试」类表述）。MUST 提供显式「重试」控件；再次编辑触发保存仍可接受作为补充。浏览器从离线恢复为 online 时，若仍有未成功的待写补丁，系统 MUST 自动再试一次或明确提示用户点击重试。不得仅静默失败。（PRD NF-02；WEB_UI toast 约定）

#### Scenario: Network or API error on save

- **WHEN** 自动保存请求失败
- **THEN** 用户看到失败提示与可重试说明，且可通过「重试」或再次编辑再次尝试保存

#### Scenario: Retry after network online

- **WHEN** 自动保存曾失败且本地仍有待写内容，随后浏览器触发 online
- **THEN** 系统自动再试保存一次，或状态区持续提示用户可点「重试」直至成功或用户离开页面
