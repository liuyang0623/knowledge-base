# Spec Delta

## ADDED Requirements

### Requirement: Mobile light edit for writers

在 `<md` 移动壳详情中，对空间角色为 `editor`/`admin` 的用户，系统 MUST 允许轻编辑：至少可改页面标题与正文基础文本/块，并走既有自动保存与失败重试反馈。MUST NOT 要求打开桌面壳才能完成上述轻量修改。`viewer` MUST 保持只读（无标题输入与写操作控件）。（PRD F-MOB-02）

#### Scenario: Editor changes title on mobile

- **WHEN** editor/admin 在移动详情修改标题并等待防抖保存
- **THEN** 标题持久化成功且状态区出现已保存类反馈（或等价）

#### Scenario: Editor edits body on mobile

- **WHEN** editor/admin 在移动详情修改正文并停止输入超过防抖间隔
- **THEN** `contentJson` 经自动保存写入服务端

#### Scenario: Viewer remains read-only on mobile

- **WHEN** viewer 打开移动详情
- **THEN** 无法编辑标题/正文；无保存/重试写控件

### Requirement: Deep-edit guidance toward desktop

移动轻编辑路径 MUST 向可编辑用户提供非阻断提示：完整/复杂编辑可在桌面完成（文案可本地化）。MUST NOT 因该提示阻止标题或正文轻编辑。（PRD F-MOB-02）

#### Scenario: Writer sees desktop hint

- **WHEN** editor/admin 处于移动详情且可编辑
- **THEN** 可见引导桌面完整编辑的说明（muted 信息条或等价），且仍可继续轻编辑

### Requirement: Touch-friendly light-edit chrome

移动详情轻编辑主路径 MUST 保证标题输入与保存状态在常规竖屏下可见可点；高级插入（如页面链接/图片）若保留，MUST 不阻挡基础编辑，或收入次要入口。破坏性确认仍用 `ConfirmDialog`；反馈用 toast。（PRD F-MOB-02；WEB_UI）

#### Scenario: Status and title reachable

- **WHEN** editor/admin 打开可编辑移动详情
- **THEN** 能看到并操作标题字段，且保存状态（或失败重试）不依赖桌面 RightRail
