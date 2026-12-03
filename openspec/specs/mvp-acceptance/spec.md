# mvp-acceptance Specification

## Purpose

定义 Knowledge Base MVP 相对 PRD §2.2 成功标准（G1–G6）的可执行验收契约：清单、通过条件、缺口与推迟项的记录方式，使团队能判定 MVP 是否可验收。（PRD §2.2）

## Requirements

### Requirement: G1–G6 acceptance checklist exists

仓库 MUST 提供一份面向操作者的 MVP 验收清单，覆盖 G1–G6，每项含：可复现步骤、期望结果、结果栏（通过 / 缺口 / 推迟）与证据指针（文档章节、命令或截图说明）。清单 MUST 与 PRD §2.2 度量对齐，并标明本变更的口径裁剪（若有）。（PRD §2.2）

#### Scenario: Operator opens acceptance doc

- **WHEN** 验收者打开仓库内 MVP 验收清单文档
- **THEN** 可见 G1–G6 六节（或等价表格），且每节含步骤与结果栏

### Requirement: G1 space and page tree flow

系统 MUST 支持验收者完成：创建空间 → 建立至少 3 级页面/目录层级 → 产出不少于 5 篇可用页面（含标题与可保存正文），且树导航可到达这些页面。（PRD §2.2 G1）

#### Scenario: Create space nested pages

- **WHEN** 已登录用户按清单创建空间并建立 ≥3 级结构与 ≥5 篇页面
- **THEN** 空间树展示该层级，打开任一篇可看到已保存内容

### Requirement: G2 search finds content

系统 MUST 支持按标题或正文关键词搜索到已发布/已保存页面，结果可跳转到目标页；验收以「主观可用命中」为通过，不要求特定召回率数值。（PRD §2.2 G2）

#### Scenario: Keyword search hits page

- **WHEN** 验收者对已知写入的关键词执行搜索
- **THEN** 结果中出现目标页且可进入该页

### Requirement: G3 links and backlinks

系统 MUST 支持页面互链（`[[页面]]` 或编辑器等价插入）并展示反向链接（被引用）。（PRD §2.2 G3）

#### Scenario: Link and see backlink

- **WHEN** 验收者在页面 A 链向页面 B 并保存
- **THEN** 在 B 的反向链接（或移动等价 Sheet）可见对 A 的引用入口

### Requirement: G4 collaboration basics

系统 MUST 支持页级评论、@ 用户触发通知、版本列表与回滚到历史内容（回滚产生新版本）。（PRD §2.2 G4）

#### Scenario: Comment mention version rollback

- **WHEN** 验收者发表评论并 @ 空间成员、查看版本列表并执行一次回滚
- **THEN** 被 @ 用户可在通知中心看到相关项（站内）；回滚后页面内容与版本历史符合产品约定

### Requirement: G5 multi-client same account data

系统 MUST 在 Web 上提供完整主路径；桌面壳与移动壳（或文档允许的窄视口等价）MUST 能使用同一账号登录并浏览同一后端数据。MVP 验收对本变更：**壳侧「轻编辑」若未交付，MUST 记为已知缺口并指向 T-121（或后续 change），不得假装通过**；登录 + 浏览 + 数据一致 MUST 通过。（PRD §2.2 G5；F-SYNC-01）

#### Scenario: Web full path

- **WHEN** 验收者在浏览器完成登录与空间/页面主路径
- **THEN** 可完成与 G1–G4 相关的 Web 操作且数据来自同一 API

#### Scenario: Shell login and browse

- **WHEN** 验收者在 Tauri 与 Capacitor（或文档等价路径）使用同一账号登录
- **THEN** 可见与 Web 一致的空间/页面数据；各端 Cookie jar 独立需各自登录

#### Scenario: Light edit gap recorded if missing

- **WHEN** 移动/桌面壳尚无可用的轻编辑入口（T-121 未完成）
- **THEN** 验收清单将 G5 轻编辑标为缺口/推迟并引用任务号，不标为整体 G5 失败若登录与浏览已通过（口径见 design）

### Requirement: G6 notification reachability MVP

MVP 验收 MUST 验证站内通知与邮件渠道可达（在邮件驱动可用或 `log` 驱动可观察的前提下）；App Push MUST NOT 作为本变更通过条件。（PRD §2.2 G6）

#### Scenario: In-app notification visible

- **WHEN** 触发一条 @ 或评论回复类通知
- **THEN** 接收方可在通知中心看到未读/列表项

#### Scenario: Email channel observable

- **WHEN** 邮件渠道开启且偏好允许（或本地 `AUTH_EMAIL_DRIVER=log`）
- **THEN** 验收者能在 SMTP 收件或 API/工人日志中观察到对应邮件投递意图

#### Scenario: App Push deferred

- **WHEN** 仅完成本 MVP 验收变更
- **THEN** 清单将 App Push 标为二期（T-200+），不阻塞 G6 MVP 通过

### Requirement: Gaps are tracked to close or defer

对表过程中发现的缺口 MUST 记入清单：要么在本变更以最小补丁关闭，要么明确推迟到既有 `T-##` / 新 change，并更新 TASKS 状态或指针。（PRD §2.2）

#### Scenario: Blocking gap fixed or deferred

- **WHEN** 某 G* 步骤失败
- **THEN** 结果栏不为空白：写明修复提交/文档，或推迟任务号与理由
