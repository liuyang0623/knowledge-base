# Tasks

## 1. Autosave 队列与失败重试

- [x] 1.1 改造 `use-page-autosave`：单飞保存 + 在途编辑合并到 `pending`，结束后续写；失败不丢草稿。用单元测试或可复现脚本验证「保存中继续输入 → 结束后仍 PATCH 最新内容」
- [x] 1.2 失败状态文案改为明确可重试；监听 `online` 对 pending/error 自动再试一次（保留显式「重试」）；toast 节流避免连败刷屏。在编辑器 UI 确认文案与按钮仍符合 WEB_UI toast 约定
- [x] 1.3 同步 `docs/TECH_DESIGN.md` §5.3（或 WEB_UI 相关行）描述在途合并与 online 重试；确认无 schema/migrate

## 2. 大页打开体验

- [x] 2.1 排查 `PageBodyEditor` / `DocumentEditor` 打开路径上的多余同步工作；必要时对非关键更新使用 `startTransition` 等，避免引入整页阻塞。用约 &lt;200 块样例页打开后可聚焦输入作为完成标准（人工秒表可选，不设 CI 门禁）

## 3. 集成验证

- [x] 3.1 手动：断网或 mock 失败 → 见失败文案与「重试」→ 恢复网络后自动或手动重试成功；保存进行中继续打字后内容最终落库；大页可编辑。桌面/移动壳同源 Web，浏览器验证即可
