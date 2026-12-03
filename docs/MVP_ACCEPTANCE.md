# MVP 验收清单（G1–G6）

| 项 | 内容 |
|---|---|
| 对应 | [PRD §2.2](./PRD.md)、[TASKS T-133](./TASKS.md)、[OPS](./OPS.md) |
| Change | `mvp-acceptance` |
| 口径 | G5c 已由 T-121 关闭；G6 App Push → T-200+（见 design） |
| 前置 | `pnpm start`；`NEXT_PUBLIC_API_URL` 留空；开发邮件 `AUTH_EMAIL_DRIVER=log` |
| 辅助脚本 | `scripts/mvp-acceptance-run.sh`（同源 `/api` 冒烟，不替代 UI 走查） |

**结果栏**：`通过` / `缺口` / `推迟`。

---

## 准备

| 检查项 | 结果 | 证据 |
|---|---|---|
| Web + API 健康 | 通过 | `GET /api/v1/health` → 200（2026-12-01） |
| 双用户可用 | 通过 | 脚本注册验码 `mvp_a_*` / `mvp_b_*` |

---

## G1 — 空间与页面树

| 步骤 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G1.1 | 创建空间 | 列表可见 | 通过 | `POST /spaces` slug `mvp-1796111073` |
| G1.2 | ≥3 级 L1→L2→L3 | 父子关系成立 | 通过 | `parentId` 链 3 级 |
| G1.3 | ≥5 篇带正文 | 可打开 | 通过 | 空间内 `pages=5` |

**G1 汇总** | 结果：通过 | 备注：API 冒烟；UI：`/spaces` 创建与树操作等价 |

---

## G2 — 搜索

| 步骤 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G2.1 | 搜独特关键词 | 命中目标页 | 通过 | `GET .../search?q=mvpkw1796111073` → 1 hit「L1 Root」 |
| G2.2 | 进入页面 | 可见内容 | 通过 | 结果含 page id，详情可读 |

**G2 汇总** | 结果：通过 | 备注：Web 顶栏搜索 UI 已交付（T-61） |

---

## G3 — 互链与反向链接

| 步骤 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G3.1 | A 内容 `pageLink`→B 并保存 | 保存成功 | 通过 | `PATCH` L1 含 `pageLink`→L3 |
| G3.2 | B 反向链接 | 可见 A | 通过 | `GET .../backlinks` → `['L1 Root']` |

**G3 汇总** | 结果：通过 | 备注：UI RightRail/Sheet（T-52） |

---

## G4 — 协作

| 步骤 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G4.1 | 甲评论 @ 乙 | 评论创建 | 通过 | comment id `0eea5fcc-…` |
| G4.2 | 乙通知中心 | 可见提及 | 通过 | `GET /notifications` type=`mention`；unread `count=1` |
| G4.3 | 版本 restore | 内容回历史且版本增多 | 通过 | versions 2→4；正文回到 `version-one-mvpkw…` |

**G4 汇总** | 结果：通过 | 备注： |

---

## G5 — 三端同账号数据

| 子项 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G5a Web | 浏览器/同源 API 主路径 | 完整可用 | 通过 | 本清单 G1–G4 + `GET /auth/me` / `/spaces` |
| G5b 壳登录浏览 | Tauri / Capacitor 或窄视口等价 | 同账号数据；独立 Cookie jar | 通过 | 等价路径：T-124 OPS §1.4 验证记录；壳加载同一 Web + 同源 `/api` |
| G5c 轻编辑 | 壳内轻编辑 | 可用或记缺口 | 通过 | **T-121** `mobile-light-edit`：窄视口 `MobileShell` + `PageBodyEditor lightEdit`；改标题/正文 → 已保存；桌面引导文案 |

**G5 汇总** | 结果：通过 | 备注：G5a–c 均满足；深编辑仍以桌面为主 |

---

## G6 — 通知可达（MVP）

| 子项 | 操作 | 期望 | 结果 | 证据 |
|---|---|---|---|---|
| G6a 站内 | @ 通知 | 通知中心可见 | 通过 | 同 G4.2；偏好 `inApp:true` |
| G6b 邮件 | log/SMTP 可观察 | 投递意图可见 | 通过 | 偏好 `email:true`；`notification-email.integration.test` 输出 `[auth-email:log]`（`AUTH_EMAIL_DRIVER=log`） |
| G6c App Push | — | 推迟 | 推迟 | **T-200+**；偏好 `appPush:false` |

**G6 汇总** | 结果：通过（MVP 范围） | 备注：生产 SMTP 见 OPS 生产清单 |

---

## 缺口与推迟汇总

| ID | 描述 | 处置 | 关联 |
|---|---|---|---|
| G6c | App Push | 推迟 | T-200–T-204 |
| — | XSS/上传安全全面复查 | 已完成 | T-130 / [SECURITY.md](./SECURITY.md) |
| — | 演示 Compose + 种子 | 已完成 | T-132 / `pnpm demo` |

---

## 本次对表记录

| 字段 | 值 |
|---|---|
| 日期 | 2026-12-01 |
| 执行者 | Agent（T-133 apply） |
| 环境 | localhost Web `:3000` + API `:4000`；`AUTH_EMAIL_DRIVER=log` |
| 阻塞补丁 | **无**（仅文档/对表 + 冒烟脚本） |
| 结论 | **通过**（G5c 已由 T-121 关闭；Push 仍按口径不阻塞） |
