# Design

## Context

见 `proposal.md`。现状：`StarterKit` + `TaskItem` + `KbCodeBlock`（CodeBlockLowlight）已注册；TipTap 各扩展自带大量 InputRule，但 T-36 关闭了 StarterKit `codeBlock`，围栏规则依赖 `KbCodeBlock`；语言是否规范化待确认。

## Goals / Non-Goals

**Goals:**
- 验收 F-EDT-06 清单中的块级快捷
- 围栏语言走 `normalizeCodeLanguage`
- 可测：规则/规范化单测 + 手工冒烟

**Non-Goals:**
- 自定义 Markdown 解析器；粘贴整篇 `.md` 转换

## Decisions

1. **优先复用 TipTap 内置 InputRule**  
   - Heading / BulletList / OrderedList / Blockquote / HorizontalRule / Bold / Italic / Code：StarterKit  
   - TaskItem：已有 `- [ ]` 类 wrapping 规则  
   - CodeBlock：由 `KbCodeBlock` 继承 CodeBlockLowlight 的围栏规则  

2. **围栏语言规范化**  
   - 扩展 `KbCodeBlock.addInputRules`（或 `extend` 覆盖）：捕获语言分组后 `normalizeCodeLanguage(lang)` 再 `setNode`  
   - 与块内语言下拉、Slash 插入默认 `plaintext` 一致  

3. **缺口处理**  
   - apply 时对照规格清单手工/测试；若某规则未启用（配置关闭），显式打开或补一条 InputRule  
   - 不在 apps/web 复制规则  

4. **与 Slash / 工具栏**  
   - 并存；快捷不替换可见入口  

## Risks / Trade-offs

- [与 `/` Slash 冲突] → Slash 在 suggestion 插件层；行首 `#` 等通常不冲突；代码块内已禁 Slash  
- [误触] → 仅空段落/行首规则；用户可 Undo  

## Migration Plan

纯前端；无 migrate。回滚：去掉自定义围栏规则扩展即可。
