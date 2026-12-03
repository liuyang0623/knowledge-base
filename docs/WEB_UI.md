# Web UI 工程规范

| 项 | 内容 |
|---|---|
| 范围 | `apps/web`（桌面/移动壳加载同一套 Web） |
| 布局视觉 | 见 [UI_LAYOUT.md](./UI_LAYOUT.md)、`.superdesign/design-system.md` |
| 实现契约 | API / 数据见 [TECH_DESIGN.md](./TECH_DESIGN.md) |

本文约定**交互与组件用法**，避免各页面自行发明一套模式。

---

## 1. 确认与打断性交互

**禁止**在产品 UI 中使用浏览器原生对话框：

- `window.confirm`
- `window.alert`
- `window.prompt`

**必须**使用应用内组件：

- 确认类操作（归档、移除成员、退出空间、删除、版本回滚等）→ `ConfirmDialog`（`apps/web/src/components/ui/confirm-dialog.tsx`），底层为 `Dialog`
- 复杂表单/详情 → `Dialog` 或 `Sheet`（侧滑），与现有 shadcn/Base UI 模式一致

原因：原生弹窗无法匹配品牌样式与深浅色，在嵌入 WebView（Tauri / Capacitor）中体验不一致，且阻塞主线程、无法统一 loading/禁用关闭。

请求进行中应锁定弹窗关闭（`pending`），避免重复提交。

---

## 2. 组件放置

| 位置 | 用途 |
|---|---|
| `components/ui/*` | 无业务语义的原语（Button、Dialog、ConfirmDialog、MessageToast…） |
| `components/layout/*` | 壳与导航布局 |
| `app/**/page.tsx` | 页面编排；可组合 ConfirmDialog / `toast`，勿再写原生 confirm |
| `/spaces/[id]` | 真数据工作区（树导航）；`/` 重定向到 `/spaces` |

新增确认场景时优先复用 `ConfirmDialog`，不要复制一套 Dialog 页脚。

编辑区写操作入口：可编辑页用 `EditorFormattingToolbar`（`components/layout`）做格式与链接/图片插入；只读/`viewer` 不渲染写工具栏。

---

## 3. 反馈：Toast Message（强制）

操作结果、API 业务错误、短暂提示 **必须**用顶部浮动 `toast`。

实现：`sonner`（shadcn 推荐 toast 库）+ 薄封装 `apps/web/src/components/ui/message-toast.tsx`（根布局挂 `MessageToaster`）。**不要**再手写一套 toast DOM。

确认弹窗：`ConfirmDialog` → `@base-ui/react` Dialog + shadcn 样式封装（同目录 `dialog.tsx`）。

```ts
import { toast } from "@/components/ui/message-toast";

toast.error("请先删除子页面后再删除此页");
toast.success("已保存");
toast.info("已复制链接");
```

**禁止**把这类提示写成页面正文里的红色段落 / banner（例如插在表单与列表之间的 `<p className="text-destructive">…</p>`）。难看、占版心、关掉还得刷页面；用户也容易对着卡着的错误连点。

| 场景 | 做法 |
|---|---|
| 创建/更新/删除/归档等操作失败或成功 | `toast.error` / `toast.success` |
| Confirm 确认后 API 失败（如 `HAS_CHILDREN`） | **关弹窗** + `toast.error`；不要把错误留在弹窗里诱使连点 |
| 列表加载失败（页面仍可交互） | `toast.error` |
| 版本列表 / 预览加载失败 | `toast.error`；列表区 muted 空态；预览 Dialog 可关 |
| 版本回滚成功 / 失败 | `toast.success` / 关 Confirm + `toast.error` |
| 空间搜索失败（顶栏 / 移动列表） | `toast.error`；结果区可用 muted「无匹配」空态 |
| 资源不可用空态（如非成员 404） | 列表区 **muted** 说明文案即可，不要用 destructive 大红字 |
| 登录/注册等**字段校验** | 可紧挨表单字段展示；仍不要用整页红色 banner 顶替 toast 做接口失败 |
| 常驻角色/权限说明（如 viewer 只读条） | **允许** muted 信息条或角色 chip；这不是 API 瞬时错误，不要用 toast 顶替 |
| 自动保存失败（T-131） | `toast.error`（连续失败宜节流）+ 状态区「保存失败，可重试」与显式「重试」；勿用正文红色段落 |

`ConfirmDialog` 的 `error` 属性仅作兼容保留；**新代码默认不要用**。

---

## 4. 破坏性操作

- 主按钮使用 `destructive` 变体（归档、移除、退出等）
- 文案说清后果（例如归档后默认列表不再显示；退出后失去成员身份）
- 取消为次要按钮（`ghost`）
- 预期会频繁失败、且可提前规避的操作：优先藏按钮或禁用，不要依赖用户点确认才看到 409
- **唯一 admin**：不要展示「退出」；列表旁用短说明引导「指定其他管理员或归档」。角色下拉对唯一 admin 锁定降级，避免点了才 409
- **有子页的软删**：可保留删除入口；若 API `HAS_CHILDREN`，关弹窗 + `toast.error("请先删除子页面…")`

## 4.1 业务错误码映射（Web）

对用户可见文案优先映射 `error.code`（如 `LAST_ADMIN`、`HAS_CHILDREN`），不要原样抛英文 API message。

---

## 5. 与 OpenSpec / Agent 文档的关系

- 交互规范变更若影响验收口径，可在对应 change 的 design/tasks 中引用本文；纯规范补充可直接改本文件，无需单独 OpenSpec change。
- Agent 入口见仓库根目录 [AGENTS.md](../AGENTS.md)；Cursor 另有 `.cursor/rules/web-ui.mdc`（编辑 `apps/web` 时生效）。**详细条文以本文为准**，AGENTS / rules 只做硬约束摘要与指针。
