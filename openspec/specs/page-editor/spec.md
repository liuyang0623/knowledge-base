# page-editor Specification

## Purpose

在空间工作区编辑页面正文：Tiptap 块编辑、JSON 读写持久化、防抖自动保存与失败可见提示（F-EDT-01/04、NF-02/05）。

## Requirements

### Requirement: Edit page body with basic blocks

系统 MUST 在工作区为有写权限的成员提供基于 Tiptap 的正文编辑器，支持至少：段落、标题（1–3）、粗斜体、有序/无序列表、待办列表、代码块、引用、分割线、基础链接。文档 MUST 以 Tiptap JSON（`contentJson`）为源。（PRD F-EDT-01）

#### Scenario: Editor loads existing JSON

- **WHEN** 成员打开已有 `contentJson` 的页面且角色为 editor/admin
- **THEN** 编辑器渲染该 JSON 并可编辑

#### Scenario: Empty document editable

- **WHEN** 页面 `contentJson` 为空对象或等价空文档
- **THEN** 编辑器显示可输入的空文档（可有 placeholder）

### Requirement: Autosave contentJson with debounce

系统 MUST 在编辑器内容变更后防抖（建议 500–1500ms）调用已有页面更新接口持久化 `contentJson`。MVP 冲突策略为后写覆盖，不要求乐观锁字段。（PRD F-EDT-04、NF-05）

#### Scenario: Debounced save succeeds

- **WHEN** editor/admin 停止输入超过防抖间隔
- **THEN** 系统将最新 JSON 写入服务端并更新保存状态为成功（或「已保存」类反馈）

#### Scenario: Rapid typing does not spam API

- **WHEN** 用户连续快速输入
- **THEN** 在防抖窗口内不应为每一次击键都发出保存请求

### Requirement: Visible save failure and retry

系统 MUST 在自动保存失败时给出可见提示（toast 与/或保存状态区），文案 MUST 明确失败且可重试（例如「保存失败，可重试」类表述）。MUST 提供显式「重试」控件；再次编辑触发保存仍可接受作为补充。浏览器从离线恢复为 online 时，若仍有未成功的待写补丁，系统 MUST 自动再试一次或明确提示用户点击重试。不得仅静默失败。（PRD NF-02；WEB_UI toast 约定）

#### Scenario: Network or API error on save

- **WHEN** 自动保存请求失败
- **THEN** 用户看到失败提示与可重试说明，且可通过「重试」或再次编辑再次尝试保存

#### Scenario: Retry after network online

- **WHEN** 自动保存曾失败且本地仍有待写内容，随后浏览器触发 online
- **THEN** 系统自动再试保存一次，或状态区持续提示用户可点「重试」直至成功或用户离开页面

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

### Requirement: Slash command menu inserts basic blocks

对可编辑页面（`editor`/`admin`），系统 MUST 支持在正文输入 `/` 后展示 Slash 命令菜单（可键盘上下选择与 Enter 确认，可 Esc 关闭）。菜单 MUST 至少能插入或切换为：标题 1–3、无序列表、有序列表、待办列表、代码块、引用、分割线。选择一项后 MUST 将对应块写入文档（替换触发用的 `/` 查询文本），且变更进入既有自动保存路径。只读/`viewer` MUST NOT 展示该菜单。（PRD F-EDT-02、F-EDT-01）

#### Scenario: Open slash menu with slash

- **WHEN** editor/admin 在可编辑正文输入 `/`
- **THEN** 出现 Slash 菜单且列出至少上述常用块命令

#### Scenario: Insert bullet list via slash

- **WHEN** 用户在 Slash 菜单选择无序列表并确认
- **THEN** 文档中出现无序列表块（或当前块转为列表），触发用的 `/…` 被清除

#### Scenario: Insert code block via slash

- **WHEN** 用户选择代码块并确认
- **THEN** 文档中出现代码块节点

#### Scenario: Filter slash commands

- **WHEN** 用户在 `/` 后继续输入过滤词（如「待办」或 `todo`）
- **THEN** 菜单仅显示匹配项（或合理模糊匹配）

#### Scenario: Viewer has no slash menu

- **WHEN** viewer 或只读模式打开页面并输入 `/`
- **THEN** 不出现 Slash 插入菜单

### Requirement: Slash may offer existing insert affordances

Slash 菜单 MAY 提供「图片」「页面链接」等已有能力入口：选择后 MUST 触发与工具栏/既有快捷方式等价的行为（如打开文件选择或 `[[` suggestion），不得发明第二套上传/鉴权路径。（PRD F-EDT-02、F-EDT-03/05）

#### Scenario: Slash page link delegates

- **WHEN** 用户在 Slash 中选择页面链接
- **THEN** 进入与现有页面链接插入等价的流程（如触发 `[[` 选择器）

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

### Requirement: Image block with authenticated upload

系统 MUST 在工作区编辑器中支持图片块。对 `editor`/`admin`，MUST 允许通过本地选文件、粘贴或拖放上传图片：调用已有文件预签名流程写入对象存储，并将图片节点插入当前文档；插入后的文档变更 MUST 进入现有自动保存路径。图片节点 MUST 携带可稳定引用的文件标识（如 `fileId`），展示时使用短时读 URL 或等价鉴权访问，不得依赖永久公开桶。（PRD F-EDT-03）

#### Scenario: Editor uploads and inserts image

- **WHEN** editor/admin 在可编辑页面选择允许的图片文件并上传成功
- **THEN** 光标处插入图片块；`contentJson` 含该图片节点；随后自动保存可将其持久化

#### Scenario: Upload failure is visible

- **WHEN** 上传预签名、直传或确认失败
- **THEN** 用户看到 toast（或等价）失败提示，且文档不插入损坏占位为成功态

#### Scenario: Viewer sees images read-only

- **WHEN** viewer 打开含图片的页面
- **THEN** 图片可阅读展示；无上传入口；不可通过编辑器改写正文

#### Scenario: Disallowed or oversized file rejected in UI

- **WHEN** 用户选择非白名单 MIME 或超过大小上限的文件
- **THEN** 前端拒绝上传并提示，不调用或立即失败于服务端校验

### Requirement: Insert and navigate page links

系统 MUST 在工作区正文中支持同空间页面链接：对 `editor`/`admin`，MUST 能通过 `[[` 触发（或等价选择器）从本空间页面列表选择目标并插入结构化链接节点；节点 MUST 携带稳定的目标页面标识（如 `pageId`）与展示文案。点击链接 MUST 在工作区内打开目标页（更新选中页/URL）。`viewer` MUST 能阅读并点击跳转，但 MUST NOT 获得插入入口。普通外链 MUST 与页面链接可区分，外链行为保持既有约定。插入后的文档变更 MUST 进入现有自动保存路径。目标不在当前空间有效页面列表中（已软删或不存在）的链接 MUST 以断链样式展示，见「Broken page link hints」。（PRD F-EDT-05、F-LNK-03）

#### Scenario: Editor inserts page link via wiki-style trigger

- **WHEN** editor/admin 在可编辑正文输入 `[[`（或打开等价选择器）并选择同空间某一页面
- **THEN** 光标处插入页面链接；`contentJson` 含目标页面标识；随后自动保存可将其持久化

#### Scenario: Click opens target in workspace

- **WHEN** 成员点击正文中的页面链接且目标仍可读
- **THEN** 工作区切换到该页面（侧栏选中与 URL 一致），不整页离开应用

#### Scenario: Viewer can follow but not insert

- **WHEN** viewer 打开含页面链接的文档
- **THEN** 链接可展示并可点击跳转；无 `[[`/选择器等插入入口

#### Scenario: Missing target renders as broken link chip

- **WHEN** 文档中存在指向已不可用页面的链接节点
- **THEN** 仍展示原标题文案，但使用断链样式（见「Broken page link hints」）

### Requirement: Broken page link hints

当 `pageLink` 的目标页面不在当前空间有效（未软删）页面列表中时，系统 MUST 将该芯片显示为与正常链接明显不同的断链样式（如删除线、弱化颜色、警示图标），并 MUST 提供可访问的提示文案「目标页面已删除」（如 `title` / `aria-label`）。点击断链芯片 MUST NOT 切换页面，MUST 以 toast 提示。断链节点 MUST 原样保留在 `contentJson` 中，不得被自动删除或改写。页面列表变化时，已打开文档中芯片的断链状态 MUST 随之更新。链接到当前页自身的芯片 MUST NOT 被判为断链。编辑、只读、移动轻编辑行为一致。（PRD F-LNK-03）

#### Scenario: Deleted target shows broken style

- **WHEN** 页面 A 正文链接到页面 B，且 B 已被软删，成员打开 A
- **THEN** 指向 B 的芯片显示断链样式，悬停可见「目标页面已删除」

#### Scenario: Click on broken link does not navigate

- **WHEN** 成员点击断链芯片
- **THEN** 当前页不变，出现 toast 提示目标页面已删除

#### Scenario: State updates when page list changes

- **WHEN** A 已打开且链接到 B，随后 B 被删除且工作区页面列表刷新
- **THEN** A 中指向 B 的芯片无需重开页面即变为断链样式

#### Scenario: Broken node is preserved

- **WHEN** 含断链的页面被编辑并自动保存
- **THEN** 断链节点仍存在于保存后的 `contentJson`（除非作者手动删除）

#### Scenario: Valid links unaffected

- **WHEN** 链接目标为当前空间未删页面（含当前页自身）
- **THEN** 芯片为正常样式，点击行为不变

### Requirement: External link protocols are restricted

编辑器中的外链（TipTap Link 或等价）MUST 仅允许安全协议（至少 `http` 与 `https`）。MUST NOT 接受 `javascript:`（及同类可执行协议）作为可点击 `href`。（PRD §7 XSS；NF-03）

#### Scenario: javascript URL rejected or neutralized

- **WHEN** 用户尝试将链接设为 `javascript:alert(1)`（粘贴或 API 设置 attrs）
- **THEN** 编辑器不产生可执行的 `javascript:` 链接（拒绝、剥离或改写为安全值）

#### Scenario: https link allowed

- **WHEN** 用户插入 `https://example.com` 链接
- **THEN** 链接可正常保存并在只读/编辑视图中作为 https 外链使用

### Requirement: Formatting toolbar for writers

对可编辑页面（`editor`/`admin`），系统 MUST 在编辑区提供常驻格式工具栏（桌面完整；移动轻编辑可精简但仍可用）。工具栏 MUST 至少支持切换或应用：粗体、斜体、有序/无序列表、待办列表，以及标题层级或代码块/引用中的至少两类块级操作。按钮 MUST 在适用时显示激活态（反映当前选区/光标块）。操作结果 MUST 进入既有自动保存路径。只读/`viewer` MUST NOT 展示写操作工具栏。（PRD F-EDT-08、F-EDT-01）

#### Scenario: Toggle bold from toolbar

- **WHEN** editor/admin 选中文本并点击工具栏粗体
- **THEN** 选区应用或取消粗体，且控件反映激活态

#### Scenario: Toggle bullet list from toolbar

- **WHEN** editor/admin 点击工具栏无序列表
- **THEN** 当前块切换为无序列表（或退出列表）

#### Scenario: Viewer has no formatting toolbar

- **WHEN** viewer 打开页面
- **THEN** 不出现格式写操作工具栏

### Requirement: Toolbar groups link and image inserts

桌面可编辑工具栏 MUST 将「页面链接」「图片」与格式控件同栏呈现（可分组），作为主插入入口之一；行为 MUST 与既有上传/`[[` 流程等价，不得另起鉴权路径。（PRD F-EDT-08、F-EDT-03/05）

#### Scenario: Image from toolbar

- **WHEN** editor/admin 点击工具栏图片并完成合法上传
- **THEN** 文档插入图片节点并进入自动保存

### Requirement: Toolbar visual affordance

格式工具栏 MUST 具备可辨认的分组与激活/禁用态（不仅是裸文字链），视觉与产品 token 一致；不得依赖难以点击的过小热区（桌面建议 ≥32px 控件高度）。（PRD F-EDT-08；UI_LAYOUT）

#### Scenario: Active state visible

- **WHEN** 光标位于已加粗文本内
- **THEN** 粗体控件呈激活样式

### Requirement: Code block syntax highlighting

系统 MUST 对正文中的代码块按节点 `language`（或等价属性）做语法高亮渲染；编辑态与只读/`viewer` 均 MUST 着色。未设置语言或未知语言 MUST 回退为纯文本样式（plaintext），不得抛错或空白块。（PRD F-EDT-10、F-EDT-01）

#### Scenario: Highlighted javascript block

- **WHEN** 页面含 `language` 为 javascript（或 ts/js 别名映射后）的代码块
- **THEN** 渲染结果对关键词/字符串等应用高亮样式（可辨认 token 类，非纯等宽灰字）

#### Scenario: Missing language falls back

- **WHEN** 旧文档代码块无 `language` 属性
- **THEN** 仍以代码块展示且不报错（plaintext）

#### Scenario: Viewer sees highlight

- **WHEN** viewer 打开含已标注语言的代码块页面
- **THEN** 代码块仍高亮，且无语言编辑控件

### Requirement: Code language selection for writers

对可编辑页面（`editor`/`admin`），每个代码块 MUST 在块内提供语言选择控件（如右上角下拉；白名单主流语言，至少含：plaintext、javascript、typescript、json、bash/shell、python、go、java、sql、html、css、yaml、markdown、rust 中的大多数）。更改语言 MUST 写入该块 `contentJson` 属性并进入既有自动保存路径。只读/`viewer` MUST NOT 展示可编辑的语言选择控件（可显示只读语言标签）。（PRD F-EDT-10）

#### Scenario: Change language persists

- **WHEN** editor/admin 将代码块语言改为 python 并触发自动保存
- **THEN** 随后加载该页时该块仍为 python 且高亮

#### Scenario: Unsupported id treated as plaintext

- **WHEN** `language` 值为白名单外字符串
- **THEN** 按 plaintext 渲染，不崩溃

### Requirement: Highlight theme follows color scheme

代码高亮样式 MUST 在浅色与深色主题下均可读（对比度可辨），并与产品 token / `.kb-prose` 协调。（PRD F-EDT-10；UI_LAYOUT）

#### Scenario: Dark mode readable

- **WHEN** 用户切换深色模式查看高亮代码块
- **THEN** 文本与背景仍可辨认（非浅色主题残留导致不可读）

### Requirement: Markdown block shortcuts for writers

对可编辑页面（`editor`/`admin`），系统 MUST 支持在空段落（或行首适用上下文）通过 Markdown 式输入并确认（通常为空格或回车，依规则）将当前块切换为对应类型。至少覆盖：

- 标题：行首 `# ` / `## ` / `### ` → heading 1–3
- 无序列表：行首 `- ` 或 `* `
- 有序列表：行首 `1. `（或等价数字+`.`）
- 待办：行首 `- [ ] ` / `- [x] `（或产品已采用的 TipTap TaskItem 等价触发）
- 引用：行首 `> `
- 分割线：行首 `---` 或 `***`（适用规则触发后）
- 代码块：行首围栏 `` ``` ``（可带语言标识）

操作结果 MUST 进入既有自动保存路径。只读/`viewer` MUST NOT 因输入触发这些写规则。（PRD F-EDT-06、F-EDT-01）

#### Scenario: Hash space makes heading

- **WHEN** editor/admin 在空段落输入 `## `（含尾随空格）
- **THEN** 当前块变为标题 2

#### Scenario: Dash space makes bullet list

- **WHEN** editor/admin 在空段落输入 `- `
- **THEN** 当前块变为无序列表项

#### Scenario: Viewer typing does not transform

- **WHEN** viewer 只读打开页面
- **THEN** 无法通过 Markdown 快捷将内容改写为新块（编辑器不可编辑）

### Requirement: Fenced code shortcut sets language

当用户以带语言标识的围栏触发代码块（如 `` ```js `` 或 `` ```python `` 后按规则完成触发）时，系统 MUST 将代码块 `language` 设为经白名单规范化后的值（复用 T-36 `normalizeCodeLanguage`）；无语言或未知标识 MUST 回退 `plaintext`。（PRD F-EDT-06、F-EDT-10）

#### Scenario: Fence with js becomes javascript

- **WHEN** editor/admin 用 `` ```js `` 快捷创建代码块
- **THEN** 该块 `language` 为 `javascript`（或规范化等价），并进入高亮路径

#### Scenario: Fence without language is plaintext

- **WHEN** editor/admin 用裸 `` ``` `` 创建代码块
- **THEN** `language` 为 `plaintext` 或不影响渲染的等价默认

### Requirement: Table blocks in page body

系统 MUST 支持在页面正文中以 TipTap JSON 表示的表格块（含行/单元格；可含表头行）。表格内容 MUST 随 `contentJson` 持久化并进入既有自动保存路径。编辑态与只读/`viewer` MUST 都能渲染表格结构。（PRD F-EDT-09、F-EDT-01）

#### Scenario: Inserted table persists

- **WHEN** editor/admin 插入表格并编辑某单元格后自动保存成功
- **THEN** 重新打开该页仍显示该表格与单元格文本

#### Scenario: Viewer can read table

- **WHEN** viewer 打开含表格的页面
- **THEN** 表格可见可读；无插入或增删行列入口

### Requirement: Insert table via Slash or toolbar

对可编辑页面，系统 MUST 提供至少一种主路径插入表格：Slash 命令「表格」（或等价），且桌面格式工具栏 MUST 提供表格插入控件。插入 MUST 产生带默认尺寸的可用表格（建议不少于 2×2，默认可为 3×3）。`viewer` MUST NOT 看到这些写入口。（PRD F-EDT-09、F-EDT-02、F-EDT-08）

#### Scenario: Slash inserts table

- **WHEN** editor/admin 在 Slash 中选择表格并确认
- **THEN** 文档出现表格节点

#### Scenario: Toolbar inserts table

- **WHEN** editor/admin 点击工具栏表格
- **THEN** 文档出现表格节点

### Requirement: Add and delete table rows and columns

对可编辑页面，当选区位于表格内时，系统 MUST 允许增加与删除行、增加与删除列（至少各一种可达操作；删除时不得使表格结构非法到无法编辑，如保留至少一行一列或产品约定的最小表）。操作结果 MUST 进入自动保存路径。（PRD F-EDT-09）

#### Scenario: Add row inside table

- **WHEN** editor/admin 在表格内触发「增加行」
- **THEN** 表格行数增加且可继续编辑新单元格

#### Scenario: Delete column inside table

- **WHEN** editor/admin 在表格内触发「删除列」且表宽允许
- **THEN** 对应列被移除，其余单元格仍可编辑
