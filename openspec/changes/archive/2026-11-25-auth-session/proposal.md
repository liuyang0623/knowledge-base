# Proposal

## Why

知识库一切写操作都依赖身份。当前仅有 API/Web 骨架，无可用账号体系。需先落地邮箱注册登录（含注册邮箱验证码）与 GitHub 三方登录，并以 Session Cookie 维持会话，作为后续空间与页面等能力的前置。

## What Changes

- 新增用户邮箱注册：提交邮箱/密码/昵称后发送邮箱验证码，验证通过后账户可用并建立会话
- 新增邮箱+密码登录、登出；会话使用 HttpOnly Cookie（服务端 Session 表）
- 新增 GitHub OAuth 登录/注册（授权回调后建户或绑定既有邮箱用户，并建立会话）
- 新增 `GET /auth/me` 返回当前用户；未登录可区分
- Web 提供注册 / 登录 / 登出与「使用 GitHub 登录」入口（本变更以 API 契约与最小可测 Web 接入为主）
- 扩展 Prisma：邮箱验证码、OAuth 身份关联；密码可空（纯 GitHub 用户）
- 共享 Zod schema 与 api-client 对齐新接口

## Non-goals

- 用户名（非邮箱）登录、手机号短信验证码
- 登录态下每次再验 OTP / 双因素
- 忘记密码重置流（可后续 change）
- 个人资料编辑、头像上传（F-ACC-02 / T-12）
- 站内通知中心（F-ACC-03）
- 空间 RBAC、页面 CRUD
- 微信 / 企微等其他三方登录
- App Push、桌面/移动壳内的原生 OAuth 深度定制（壳仍走同一 Web Cookie，本变更不单独做原生 SDK）

## PRD 覆盖

- **F-ACC-01**（邮箱注册登录、登出、会话保持）；扩展：注册邮箱验证码 + GitHub OAuth（原 TECH 将 OAuth 列二期，本变更按产品决定提前）

## Capabilities

### New Capabilities

- `user-auth`: 账号身份、邮箱验证码注册、密码登录、GitHub OAuth、Session Cookie 会话与登出、当前用户查询

### Modified Capabilities

- （无；主规格目录尚为空）

## Impact

- **API**（`services/api`）：鉴权路由、Session/Cookie 中间件、邮件发码、GitHub OAuth、Prisma migrate
- **shared / api-client**：Zod 与客户端方法
- **Web**（`apps/web`）：登录/注册页与会话态；后续桌面/移动壳复用同一 Cookie 策略（本变更不实现壳）
- **依赖**：argon2/bcrypt、SMTP（或开发态控制台输出验证码）、GitHub OAuth App 环境变量
- **环境**：`.env.example` 增加 `SESSION_SECRET`、`SMTP_*`、`GITHUB_CLIENT_ID/SECRET`、`GITHUB_CALLBACK_URL`、`WEB_ORIGIN`
