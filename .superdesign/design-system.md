# Knowledge Base — Design System (Apple-inspired)

## Product context

Block-editor team knowledge base. Shell: top bar + page tree + editor + collapsible right rail (A expanded / C collapsed).

## Visual north star

**Apple productivity apps** (Notes, Finder sidebar, Settings, Safari reader) — not iOS marketing pages, not skeuomorphic “glass for glass’s sake”.

Principles:
1. **Content first** — chrome is quiet; document is the hero
2. **Clarity** — large type hierarchy, generous whitespace in editor, compact but airy sidebars
3. **Deference** — UI never outshines content; one accent color only
4. **Depth via materials** — light fills + hairline separators; soft blur on sidebars when possible; avoid heavy drop shadows
5. **Familiar controls** — pill search fields, continuous corner radii, SF-style symbols (Lucide as stand-in)

## Color (light)

| Token | Value | Use |
|---|---|---|
| Window bg | `#F5F5F7` | App chrome behind panels |
| Surface | `#FFFFFF` | Editor, raised panels |
| Sidebar | `#F5F5F7` / translucent | Left tree |
| Separator | `rgba(0,0,0,0.08)` | Hairlines |
| Label | `#1D1D1F` | Primary text |
| Secondary label | `#86868B` | Meta, placeholders |
| **System Blue** | `#007AFF` | Primary actions, focus, active tree, links |
| Blue fill (selected) | `rgba(0,122,255,0.12)` | Active row / chip |
| Fill quaternary | `rgba(120,120,128,0.08)` | Hover rows, input wells |
| Danger | `#FF3B30` | Destructive |

Dark mode (later): `#1C1C1E` surfaces, `#0A84FF` blue, white labels at 0.85–1 opacity.

**Do not use**: teal brand from earlier pass, purple gradients, neon, thick colored borders, multi-accent rainbow.

## Typography

Stack (web):
```css
font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI",
  "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
```

- Page title: 28–34px, semibold (≈ SF Pro Display)
- Body: 17px, line-height 1.6–1.7 (Notes-like reading)
- Sidebar: 13px
- Meta: 12–13px secondary label
- Code: SF Mono / ui-monospace

## Layout & shape

- Corner radius: controls **8–10px**; panels **12px**; search field **full pill** or 10px continuous
- Left tree ~240–260px; right rail ~300px or **44px icon strip** when collapsed
- Editor measure: ~680–720px when rail open; ~780–820px when reading
- Top bar height **52px**, visually light (white/translucent), hairline bottom border
- No card wrapping the whole editor; cards only for comment threads

## Components (Apple cues)

- **Primary button**: filled system blue, white label, 8–10px radius
- **Secondary**: gray fill (`rgba(120,120,128,0.16)`), dark label
- **Ghost / toolbar**: icon-only, 28–32px hit target
- **Tree row**: 28–32px tall; selected = blue wash + blue label; hover = quaternary fill
- **Search**: recessed gray well, leading magnifier, rounded
- **Tabs in right rail**: segmented control feel (muted track, selected white/raised) or underline — prefer segmented
- **Separators**: 1px hairline, never 2px chunky borders

## Motion

- 200ms `ease` for rail collapse
- Prefer opacity/transform; avoid bounce except subtle spring on sheet (mobile later)

## Motion / interaction copy

Toolbar labels short; Chinese UI OK. Empty states: one calm sentence + single blue CTA.

## Anti-patterns

- Dashboard KPI strips in the editor shell
- Heavy Material shadows / elevation stacks
- Colored sidebar backgrounds (keep neutral gray)
- Custom display serifs or “AI purple”
