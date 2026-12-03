# Design

## Context

见 `proposal.md` Why。现状：`MobileShell` 详情已挂 `PageBodyEditor`（`compact` + `editable={canEdit}`），与桌面共用自动保存；G5c 仍记缺口。问题在产品口径与触控 UX，而非缺 API。

## Goals / Non-Goals

**Goals:**
- 明确移动 = 轻编辑；桌面 = 完整编辑主场
- 用最少 UI 改动收口 F-MOB-02 与 G5c
- 复用 `PageBodyEditor` / autosave，不新开编辑栈

**Non-Goals:**
- 新移动编辑器包、虚拟键盘原生桥、离线队列

## Decisions

1. **`PageBodyEditor` 增加 `lightEdit`（或 `variant="light"`）供移动调用**  
   - 展示 muted「完整编辑建议在桌面完成」  
   - 主路径保留标题 + 正文；图片/页面链接按钮收入「更多」菜单或次要行，避免顶栏拥挤  
   - 桌面 `AppShell` 不传该变体  

2. **不改 API / 角色模型**  
   - 仍靠 `workspace.canEdit`；viewer 行为不变  

3. **验收**  
   - 窄视口或 Capacitor WebView：改标题/一段正文 → 已保存；更新 `MVP_ACCEPTANCE` G5c 为通过并摘缺口表  

## Risks / Trade-offs

- [移动仍可用较完整 TipTap] → 可接受；规格只要求轻路径可用 + 引导，不强制禁用高级块  
- [键盘遮挡] → 依赖现有 ScrollArea + safe-area；严重机型问题另开 change  

## Migration Plan

纯前端；无 migrate。回滚相关 UI 提交即可。
