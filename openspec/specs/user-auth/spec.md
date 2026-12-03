# user-auth Specification

## Purpose

提供知识库用户身份与会话：邮箱注册（含验证码激活）、邮箱密码登录、GitHub 三方登录、登出，以及基于 Cookie 的会话保持与当前用户查询（F-ACC-01）。

## Requirements

### Requirement: Email registration with verification code

系统 MUST 支持用户使用邮箱、密码与显示名发起注册；MUST 向该邮箱发送一次性验证码；在验证码校验成功之前 MUST NOT 发放已登录会话。验证成功后 MUST 创建可用账户并发放会话。同一邮箱已存在可用账户时 MUST 拒绝重复注册。（PRD F-ACC-01）

#### Scenario: Register request sends verification code

- **WHEN** 客户端提交合法的邮箱、密码（长度符合策略）与显示名，且该邮箱尚无已验证账户
- **THEN** 系统接受注册请求、向该邮箱投递验证码，且此时响应中不包含已登录会话 Cookie

#### Scenario: Verify code activates account and session

- **WHEN** 客户端提交正确且未过期的邮箱验证码（及注册上下文所需标识）
- **THEN** 系统将账户标记为已验证可用、创建服务端会话，并设置 HttpOnly Session Cookie

#### Scenario: Invalid or expired verification code

- **WHEN** 客户端提交错误、已使用或已过期的验证码
- **THEN** 系统拒绝激活、不发放会话，并返回可区分的客户端错误

#### Scenario: Duplicate email rejected

- **WHEN** 客户端对已验证可用的邮箱再次发起注册
- **THEN** 系统拒绝注册且不覆盖既有账户

### Requirement: Email and password login

系统 MUST 允许已验证用户使用邮箱与密码登录。凭证正确时 MUST 创建服务端会话并设置 HttpOnly Session Cookie。凭证错误或邮箱未完成验证时 MUST 拒绝登录且不泄露多余账户细节。（PRD F-ACC-01）

#### Scenario: Successful password login

- **WHEN** 已验证用户提交正确的邮箱与密码
- **THEN** 系统创建会话并设置 Session Cookie，后续带 Cookie 的请求可识别该用户

#### Scenario: Wrong password

- **WHEN** 用户提交存在的邮箱但错误密码
- **THEN** 系统拒绝登录且不发放会话

#### Scenario: Unverified email cannot login with password

- **WHEN** 用户已发起注册但尚未完成邮箱验证码校验，并尝试密码登录
- **THEN** 系统拒绝登录，并提示需完成邮箱验证（或等价错误码）

### Requirement: Logout ends session

系统 MUST 提供登出能力：清除或作废当前 Session，并使客户端 Session Cookie 失效。（PRD F-ACC-01）

#### Scenario: Logout while authenticated

- **WHEN** 已登录用户请求登出
- **THEN** 服务端会话失效，后续仅凭原 Cookie 的请求 MUST 被视为未登录

### Requirement: Session cookie persistence

系统 MUST 使用服务端会话 + HttpOnly Cookie 保持登录态。Cookie MUST 使用适合 Web 同源（或配置的共父域）的 SameSite 策略（MVP 默认 `Lax`）；生产环境 MUST 支持启用 `Secure`。可选 `Domain` MUST 仅在运维明确配置共父域时使用。会话 MUST 有过期时间；过期后 MUST 视为未登录。桌面/移动壳加载同一 Web 时 MUST 复用同一 Cookie 会话机制，不得另发一套会话凭证格式。（PRD F-ACC-01、F-SYNC-01；TECH Session Cookie）

#### Scenario: Authenticated me endpoint

- **WHEN** 客户端携带有效 Session Cookie 请求当前用户信息
- **THEN** 系统返回该用户的稳定标识、邮箱、显示名等公开资料字段（不含密码哈希）

#### Scenario: Missing or invalid session

- **WHEN** 客户端未携带 Cookie 或 Cookie 对应会话不存在/已过期
- **THEN** 当前用户接口返回未认证状态（如 401），且不创建新会话

#### Scenario: Cookie flags suitable for same-site web shells

- **WHEN** 服务在默认开发配置下签发 Session Cookie
- **THEN** Cookie 为 HttpOnly、SameSite=Lax、Path=/，且未强制错误的跨站 Domain（除非显式配置 `COOKIE_DOMAIN`）

### Requirement: GitHub OAuth sign-in

系统 MUST 支持通过 GitHub OAuth 授权码流程登录或注册。首次成功授权 MUST 创建用户（若 GitHub 提供主邮箱且与已有已验证邮箱冲突，MUST 按明确规则关联或拒绝，见设计）；随后 MUST 发放与邮箱登录相同形态的 Session Cookie。用户取消授权或 OAuth 失败时 MUST NOT 发放会话。（产品扩展 F-ACC-01）

#### Scenario: First-time GitHub login creates user and session

- **WHEN** 用户完成 GitHub 授权且系统尚未绑定该 GitHub 账户
- **THEN** 系统创建（或关联）本地用户、持久化 OAuth 身份，并设置 Session Cookie

#### Scenario: Returning GitHub user signs in

- **WHEN** 已绑定过的 GitHub 账户再次完成授权
- **THEN** 系统识别既有用户并设置新的 Session Cookie，不创建重复用户

#### Scenario: User denies GitHub authorization

- **WHEN** 用户在 GitHub 授权页拒绝或回调携带错误
- **THEN** 系统不发放会话，并允许前端展示失败结果

### Requirement: Auth rate limits and code safety

系统 MUST 对验证码发送与校验、登录失败施加合理限流或锁定策略，降低暴力枚举与轰炸风险。验证码 MUST 有有效期与尝试次数上限；存储侧 MUST NOT 以明文可逆方式长期保存可用验证码（或等价安全存储）。密码 MUST 以不可逆哈希存储。

#### Scenario: Verification code expires

- **WHEN** 验证码超过有效期后用户再提交校验
- **THEN** 系统拒绝激活且不发放会话

#### Scenario: Too many code send requests

- **WHEN** 同一邮箱或同一客户端在短时间内反复请求发送验证码超过限制
- **THEN** 系统拒绝继续发送并返回限流错误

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
