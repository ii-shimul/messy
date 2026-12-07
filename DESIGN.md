---
name: messy
description: Rubricated bone-paper register fused with Datamatics inverted data bars and monospace cellular grids for Bangladesh shared messes.
world: "rw-centre-rail-reference-setting"
colors:
  bone-paper: "#F3EEE3"
  bone-elevated: "#FAF7F0"
  iron-black: "#1A1A1A"
  slate-ink: "#6B6B6B"
  ash-rule: "#B7B7B7"
  hairline-warm: "#D6CFC0"
  rubric-vermilion: "#C23A2A"
  rubric-tint: "#F9ECEA"
  moss-settled: "#2B6A45"
  moss-tint: "#EAF3ED"
  amber-pending: "#B45309"
  amber-tint: "#FEF3C7"
typography:
  display:
    fontFamily: "Georgia, 'Liberation Serif', 'Times New Roman', serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Georgia, 'Liberation Serif', 'Times New Roman', serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.rubric-vermilion}"
    textColor: "{colors.bone-elevated}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.iron-black}"
    textColor: "{colors.bone-elevated}"
  button-secondary:
    backgroundColor: "{colors.bone-elevated}"
    textColor: "{colors.iron-black}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "10px 16px"
  detent-active:
    backgroundColor: "{colors.rubric-vermilion}"
    textColor: "{colors.bone-elevated}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
  detent-inactive:
    backgroundColor: "{colors.bone-paper}"
    textColor: "{colors.iron-black}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 14px"
  inverted-strip:
    backgroundColor: "{colors.iron-black}"
    textColor: "{colors.bone-elevated}"
    typography: "{typography.mono}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  input-field:
    backgroundColor: "{colors.bone-elevated}"
    textColor: "{colors.iron-black}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
  surface-plate:
    backgroundColor: "{colors.bone-elevated}"
    textColor: "{colors.iron-black}"
    rounded: "{rounded.none}"
    padding: "16px"
---

# Design System: messy

<!-- impeccable:design-map -->
Name: messy
World: rw-centre-rail-reference-setting
Colors: primary: rubric-vermilion #C23A2A; neutral: bone-paper #F3EEE3; semantic: moss-settled #2B6A45; neutral: bone-elevated #FAF7F0; neutral: iron-black #1A1A1A; neutral: slate-ink #6B6B6B (+2 more in the sidecar)
Fonts: Georgia (display, headline); ui-sans-serif (title, body, label); ui-monospace (mono)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 20px, 2xl 28px
Radius: none 0px
North Star: "The Inverted Reference Matrix"
Rules:
- The Zero-Decoration Accent Rule. Rubric Vermilion (`#C23A2A`) appears only on active detents, primary actions, section keys, and focus/alert apparatus—never as decorative fills.
- The Inverted Signal Rule. Solid Iron Black (`#1A1A1A`) inversion (`#FAF7F0` ink) is reserved for high-priority structural anchors: the daily `COOK | SHOPPER | MONTH` strip, the active bottom-nav tab, and the active-day header column in the Meals Sheet.
- The Tabular Matrix Rule. All meal grid cells, daily cook totals, dates, and 2-decimal BDT amounts render in `ui-monospace` with `font-variant-numeric: tabular-nums`.
- The Flat-By-Default Rule. Never use drop shadows or blurred glass; convey hierarchy through paper contrast, `#1A1A1A` structural inversions, and hairline borders.
Don't:
- Don't add `rounded-*` classes, drop shadows (`shadow-sm`), or backdrop blurs.
- Don't render full-screen `#000000` dark canvases everywhere—keep inversion scoped to data strips, active tabs, and critical bars.
- Don't use Rubric Vermilion (`#C23A2A`) for positive balances (use Moss Settled `#2B6A45`).
Do:
- Do enforce `0px` border-radius on every plate, button, badge, cell, and input (`--radius-none: 0px`).
- Do format all BDT amounts to 2 decimal places and meal counts in `tabular-nums` monospace (`+340.50 BDT`, `1/1`).
- Do pair `#1A1A1A` inverted data strips with warm `#F3EEE3` / `#FAF7F0` paper surfaces to preserve daylight comfort.
- Do keep form inputs at `16px` (`1rem`) on mobile so iOS Safari never zooms on focus.
Full: .impeccable/design-full.md (read a section when you need its detail)
