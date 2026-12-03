# page-comments Specification

## Purpose

为页面提供整页评论与回复的读写 API，并在工作区评论面板展示与发表。（PRD F-CMT-01/02）

## Requirements

### Requirement: List page comments as threads

系统 MUST 允许空间成员列出某未软删页面的评论：以根评论为主、按时间升序；每条根评论可含按时间排序的直接回复。响应 MUST 含作者公开信息（至少 displayName）、`body`、`createdAt`、`id`、`parentId`，以及该评论的结构化 mentions（若有）。根评论 MUST 含解决状态 `resolvedAt` 与 `resolvedBy`（未解决时均为 `null`；解决人账号已删除时 `resolvedBy` 为 `null`）；回复上两者恒为 `null`。已解决线程 MUST 仍出现在列表中。非成员或不存在/已删页 MUST 拒绝（建议 404）。`viewer` MUST 可读。（PRD F-CMT-02、F-CMT-03、F-MEN-01）

#### Scenario: Member lists threads

- **WHEN** 空间成员请求某页评论且存在根评论与回复
- **THEN** 返回线程结构；回复挂在对应父评论下

#### Scenario: Non-member denied

- **WHEN** 非成员请求评论列表
- **THEN** 系统拒绝（404）

#### Scenario: Resolution fields in list

- **WHEN** 某线程已被解决
- **THEN** 列表中该根评论的 `resolvedAt` 为解决时间、`resolvedBy` 为解决人，其回复的两字段为 `null`

### Requirement: Create comment and reply

系统 MUST 允许空间成员对未软删页发表根评论，以及对同页已有评论发表回复（`parentId` 指向同页评论）。正文 MUST 非空（合理长度上限）。作者 MUST 为当前用户。`viewer` MUST 可写评论（协作默认）。创建成功后列表 MUST 能看到新评论。非法 `parentId`（跨页/不存在）MUST 失败（400）。回复一条已解决的线程时，系统 MUST 在同一操作中将该线程重新打开（清空解决状态）。创建请求 MAY 附带结构化 `mentionedUserIds`；合法 mention 的持久化与返回见 `mentions` 能力。（PRD F-CMT-01、F-CMT-03、F-MEN-01）

#### Scenario: Post root comment

- **WHEN** 成员对某页提交非空正文且无 parentId
- **THEN** 创建根评论，作者为当前用户

#### Scenario: Post reply

- **WHEN** 成员对同页某评论以 parentId 回复
- **THEN** 创建回复并出现在该父评论的回复列表中

#### Scenario: Invalid parent rejected

- **WHEN** parentId 指向其它页或不存在的评论
- **THEN** 请求失败且不创建评论

#### Scenario: Reply reopens resolved thread

- **WHEN** 任意成员（含非发起人的 viewer）回复一条已解决的线程
- **THEN** 回复创建成功，且该线程的 `resolvedAt` 与 `resolvedBy` 变为 `null`

### Requirement: Workspace comments panel

工作区桌面 RightRail「评论」与移动 Sheet「评论」MUST 展示当前页真实评论线程，并允许成员发表根评论与回复。无选中页时 MUST 有 muted 提示。加载/发表失败 MUST toast，禁止正文红字错误段。Demo 无 workspace 时可保持说明占位。（PRD F-CMT-01/02）

#### Scenario: Panel shows and posts

- **WHEN** 用户在工作区打开评论面板并发表一条根评论
- **THEN** 面板列表出现该评论（作者为当前用户）

### Requirement: Resolve and reopen threads

系统 MUST 提供 `POST /comments/:id/resolve` 与 `POST /comments/:id/reopen`，对根评论所代表的线程设置或清除解决状态，两者 MUST 幂等。允许操作者：该线程根评论的作者（任何角色，含 viewer），或所在空间的 `editor|admin`。其他成员 MUST 返回 403；非成员、评论不存在或页面已软删 MUST 返回 404；目标是回复而非根评论 MUST 返回 400。成功 MUST 返回根评论的公开字段。（PRD F-CMT-03）

#### Scenario: Author viewer resolves own thread

- **WHEN** viewer 解决自己发起的线程
- **THEN** 返回 200，`resolvedAt` 有值、`resolvedBy` 为该 viewer

#### Scenario: Editor resolves others' thread

- **WHEN** editor 解决别人发起的线程
- **THEN** 返回 200，线程变为已解决

#### Scenario: Other viewer forbidden

- **WHEN** viewer 解决或重新打开别人发起的线程
- **THEN** 返回 403，状态不变

#### Scenario: Reply id rejected

- **WHEN** 对一条回复调用 resolve
- **THEN** 返回 400，数据不变

#### Scenario: Idempotent

- **WHEN** 对已解决线程再次 resolve
- **THEN** 返回 200，`resolvedAt` 与 `resolvedBy` 保持首次解决时的值

#### Scenario: Reopen clears state

- **WHEN** 有权限者重新打开已解决线程
- **THEN** `resolvedAt` 与 `resolvedBy` 为 `null`

#### Scenario: Non-member denied

- **WHEN** 非成员对某评论调用 resolve
- **THEN** 返回 404

### Requirement: Resolved threads in comments panel

工作区评论面板（桌面右栏与移动 Sheet）MUST 对有权限的用户在未解决线程上提供「解决」，在已解决线程上提供「重新打开」；无权限时 MUST NOT 显示这两个操作。已解决线程 MUST 默认隐藏，存在已解决线程时 MUST 显示「已解决 N 条」及显示/隐藏开关。显示时已解决线程 MUST 以弱化样式呈现，并标注解决人与时间。所有线程都已解决且隐藏时 MUST 显示「没有未解决的评论」。操作失败 MUST 用 toast。（PRD F-CMT-03）

#### Scenario: Resolve hides thread

- **WHEN** 有权限的用户点击某线程的「解决」
- **THEN** 该线程从默认列表消失，「已解决 N 条」计数加一

#### Scenario: Show resolved

- **WHEN** 用户点击「显示」
- **THEN** 已解决线程以弱化样式出现，标注「已解决 · 解决人 · 时间」

#### Scenario: Viewer sees no action on others' threads

- **WHEN** viewer 浏览别人发起的线程
- **THEN** 不显示「解决」或「重新打开」

#### Scenario: All resolved

- **WHEN** 页面所有线程都已解决且未开启显示
- **THEN** 面板显示「没有未解决的评论」与显示开关

### Requirement: Comment authors carry avatars

评论列表、发表评论及解决/重新打开接口返回的每条评论（根评论与回复）的 `author` MUST 含 `avatarUrl`，取值规则与当前用户的 `avatarUrl` 一致（自定义头像 → GitHub 头像 → `null`）。工作区评论面板 MUST 在每条根评论与回复的作者名旁显示头像；无头像或图片加载失败时 MUST 显示昵称首字母。评论输入框的 @ 候选列表 MUST 显示候选成员头像。（PRD F-ACC-02）

#### Scenario: Author with custom avatar

- **WHEN** 设置了自定义头像的用户发表评论，其他成员打开评论面板
- **THEN** 该评论作者字段 `avatarUrl` 为其头像地址，面板显示其头像

#### Scenario: Author without avatar

- **WHEN** 无任何头像的用户回复评论
- **THEN** 回复的 `author.avatarUrl` 为 `null`，面板显示其昵称首字母

#### Scenario: Avatar change reflected

- **WHEN** 作者更换头像后成员重新加载评论
- **THEN** 该作者所有评论的 `avatarUrl` 都是新地址
