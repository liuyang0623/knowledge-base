# Design

## Context

见 `proposal.md` Why。现状：`usePageAutosave` 防抖 ≈800ms → `PATCH`；失败 toast + 状态「保存失败」+「重试」。`persistFor` 在 `savingRef` 为真时直接 return，定时器已清空 `pendingRef` 时会丢在途编辑。无 `online` 监听。大页性能依赖 TipTap 默认可接受，本变更以「不引入额外阻塞、可验证」为主。

## Goals / Non-Goals

**Goals:**
- 在途保存与后续编辑合并，保证最终写出最新草稿
- 失败文案 + online 再试，对齐 NF-02
- 大页打开路径无额外同步重活；给出可复现验证步骤

**Non-Goals:**
- 改 API / Prisma；共编锁；虚拟列表；改防抖默认区间以外的产品策略

## Decisions

1. **队列模型：单飞 + 合并待写（client-only）**  
   - 保存开始时持有 in-flight；期间 `queueTitle`/`queueContent` 只写 `pendingRef`。  
   - `finally` 后若 `pendingRef` 非空则立即再 `persist`（可再防抖 0 或短延迟避免紧贴连发）。  
   - 优于并行多 PATCH（乱序覆盖风险）与「丢弃再等用户重输」。

2. **失败文案与 online 再试**  
   - 状态区：「保存失败，可重试」；toast 保持短句，避免刷屏（同页连续失败可节流）。  
   - `window` `online`：若 `status===error` 或存在 pending，调用现有 `retry`/`flush` 一次。  
   - 不引入第三方 offline 库。

3. **大页（NF-01）**  
   - 优先排查打开路径上的多余重渲染 / 同步 JSON 深比较热点；必要时对非关键更新用 `startTransition`，不改 DocumentEditor 架构。  
   - 验收：构造约 &lt;200 块文档，人工确认可聚焦输入；不设 CI 性能门禁。

## Risks / Trade-offs

- [在途合并后二次 PATCH] → 多一次请求；可接受，语义清晰  
- [online 自动重试失败] → 仍保留显式「重试」，不静默  
- [大页优化不足] → 记录缺口，不扩大到虚拟滚动（另开 change）

## Migration Plan

纯前端；无 migrate。回滚即还原 `use-page-autosave` / 编辑器壳相关提交。
