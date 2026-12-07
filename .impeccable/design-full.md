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

## Overview

**Creative North Star: "The Inverted Reference Matrix"**

`messy` synthesizes the daylight editorial warmth of **Centre-Rail Reference** with the stark tabular rigor and high-contrast block inversions of **Datamatics Lattice**. Unbleached bone paper (`#F3EEE3`) and elevated plates (`#FAF7F0`) eliminate daytime phone glare, while solid Iron Black (`#1A1A1A`) inverted data strips, crisp `1px` tick-bar rules, and monospace tabular grids lock attention onto today's cook count, meal switches, and two-decimal BDT settlements.

Because `messy` is an Operate-mode daily utility used across Android and iOS phones in Bangladesh, standard web controls and instant scannability always lead. Every corner stays strictly `0px`, drop shadows stay absent, and Rubric Vermilion (`#C23A2A`) marks only active meal detents, focus outlines, section keys, and locked/alert brackets.

**Key Characteristics:**
- Unbleached bone ground (`#F3EEE3`) with warm elevated plates (`#FAF7F0`) and zero drop shadows.
- High-contrast `#1A1A1A` inverted strips (`#FAF7F0` text) for the `COOK | SHOPPER | MONTH` bar, active bottom-nav tab, and alert headers.
- Strictly square `0px` geometry across every button, input, detent, cell, and stamp.
- `Georgia` serif titles paired with uppercase tracked sans apparatus labels, `1px` calibrated header tick-bars, and tabular `ui-monospace` data matrices.
- Single Rubric Vermilion (`#C23A2A`) primary accent paired with Moss Settled (`#2B6A45`) for positive balances and active states.

## Colors

The palette pairs warm paper neutrals with sharp `#1A1A1A` structural inversions, Rubric Vermilion (`#C23A2A`) interactive emphasis, and state-only Moss and Amber tones.

### Primary
- **Rubric Vermilion** (`#C23A2A`): Active ON meal detents, primary action buttons, section key markers (`§`, `L`, `D`), active bottom-nav top rule, and focus outlines.
- **Rubric Tint** (`#F9ECEA`): Subtle warm wash for Manager edit-alert brackets, error banners, and locked past-date callouts.

### Neutral
- **Bone Paper** (`#F3EEE3`): Root viewport canvas designed for low-glare daylight and evening phone reading.
- **Bone Elevated** (`#FAF7F0`): Elevated surface plate for forms, register rows, inputs, and sticky navigation bars.
- **Iron Black** (`#1A1A1A`): Primary ink, structural borders, and inverted data-strip / active-tab backgrounds (`#FAF7F0` text on `#1A1A1A`).
- **Slate Ink** (`#6B6B6B`): Secondary descriptions, phone metadata, inactive navigation labels, and column subheaders.
- **Ash Rule** (`#B7B7B7`): Input borders at rest and disabled control outlines.
- **Hairline Warm** (`#D6CFC0`): Standard `1px` cell and row dividers inside registers and meal matrices.

### Semantic (State-Only)
- **Moss Settled** (`#2B6A45`) / **Moss Tint** (`#EAF3ED`): Positive meal balances (`+340.50 BDT`), active member badges, and open-month indicators.
- **Amber Pending** (`#B45309`) / **Amber Tint** (`#FEF3C7`): Pending WhatsApp invites and offline queued-sync banners.

### Named Rules
**The Zero-Decoration Accent Rule.** Rubric Vermilion (`#C23A2A`) appears only on active detents, primary actions, section keys, and focus/alert apparatus—never as decorative fills.

**The Inverted Signal Rule.** Solid Iron Black (`#1A1A1A`) inversion (`#FAF7F0` ink) is reserved for high-priority structural anchors: the daily `COOK | SHOPPER | MONTH` strip, the active bottom-nav tab, and the active-day header column in the Meals Sheet.

## Typography

**Display Font:** `Georgia, 'Liberation Serif', 'Times New Roman', serif` (zero-latency offline PWA serif stack).
**Body & Apparatus Font:** `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`.
**Numeric / Matrix Font:** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`.

**Character:** Serif headings anchor mess identity and section hierarchy, tracked uppercase sans (`11px`, `0.08em`) carries navigation and keys, and crisp `ui-monospace` (`tabular-nums`) enforces exact column alignment in the Meals Sheet and BDT settlement tables.

### Hierarchy
- **Display** (`700`, `1.5rem` / `24px`, `1.2` line-height, `-0.015em`): Active mess title and auth screen headings (`Georgia`).
- **Headline** (`700`, `1.125rem` / `18px`, `1.3` line-height): Section titles such as `Today's Register` or `Monthly Meals Sheet` (`Georgia`).
- **Title** (`700`, `0.9375rem` / `15px`, `1.35` line-height): Row titles (`Lunch`, `Dinner`, member names).
- **Body** (`400`, `0.875rem` / `14px`, `1.5` line-height): Form inputs, audit reasons, helper copy.
- **Label / Apparatus** (`700`, `0.6875rem` / `11px`, `1.2` line-height, `0.08em` tracking, uppercase): Rubric section keys (`§ 01`), table column headers, stamped status tags, and bottom nav tabs.
- **Mono Matrix** (`700`, `0.875rem`–`1.25rem`, `tabular-nums`): Meal counts (`1/1`), cook totals, meal rates, and 2-decimal BDT balances.

### Named Rules
**The Tabular Matrix Rule.** All meal grid cells, daily cook totals, dates, and 2-decimal BDT amounts render in `ui-monospace` with `font-variant-numeric: tabular-nums`.

## Layout

Mobile-first single-column register (`max-w-2xl`, `16px`–`18px` horizontal padding) topped by a `1px` tick-bar hairline header (`border-b: 1px solid #1A1A1A`), an inverted `#1A1A1A` daily data strip (`grid-cols-3`), and a persistent 5-tab hairline bottom navigation bar (`pb-24` safe bottom clearance). Register rows use a calibrated three-column grid (`label` | `1-letter rubric key` | `right-aligned value or detent`). Monthly Meals Sheet uses a horizontal-scroll `1px`-bordered monospace matrix with a sticky member column.

## Elevation & Depth

Surfaces are completely flat (`box-shadow: none`). Hierarchy relies on `#F3EEE3` vs `#FAF7F0` paper contrast, `#1A1A1A` inverted strips, and `1px` / `2px` hairline borders.

### Named Rules
**The Flat-By-Default Rule.** Never use drop shadows or blurred glass; convey hierarchy through paper contrast, `#1A1A1A` structural inversions, and hairline borders.

## Shapes

Strictly square `0px` geometry everywhere (`border-radius: 0px`). Every plate, button, input, detent, matrix cell, status stamp, and navigation tab keeps sharp 90-degree corners.

## Components

### Buttons & State Detents
- **Shape:** Sharp square corners (`0px` radius).
- **Primary Button / Active Detent:** Solid Rubric Vermilion (`#C23A2A`) fill, Bone Elevated (`#FAF7F0`) uppercase label text, `1px solid #C23A2A` border, `10px 16px` padding (`8px 14px` on detents).
- **Hover / Focus:** Hover shifts Primary fill to Iron Black (`#1A1A1A`); keyboard focus renders a `2px solid #C23A2A` outline with `2px` offset.
- **Secondary / Inactive Detent:** Bone Elevated (`#FAF7F0`) or Bone Paper (`#F3EEE3`) fill, `1px solid #1A1A1A` border, Iron Black text; disabled drops to Ash Rule (`#B7B7B7`) border and `#6B6B6B` text at `0.6` opacity.

### Inverted Data Strip & Tick-Bar
- **Data Strip:** Full-width `#1A1A1A` background with `#FAF7F0` monospace values divided by `1px solid rgba(250, 247, 240, 0.25)` vertical hairlines.
- **Tick-Bar:** `6px`-tall hairline stripe (`1px` vertical `#1A1A1A` ticks at irregular `2px`/`5px`/`9px` intervals) crowning the top header.

### Status Stamps & Brackets
- **Style:** Sharp `0px` badges with `1px` border (`10px`–`11px` uppercase tracked sans): Moss Settled (`#2B6A45` / `#EAF3ED`) for `ACTIVE`/`OPEN`, Amber Pending (`#B45309` / `#FEF3C7`) for `PENDING`/`OFFLINE`, Rubric Vermilion (`#C23A2A` / `#F9ECEA`) for `LOCKED`/`CLOSED`.
- **Alert Bracket:** Left `2px solid #C23A2A` vertical bar with `#F9ECEA` wash for Manager edit alerts and validation messages.

### Surface Plates & Matrix Cells
- **Register Plates:** `#FAF7F0` background, `1px solid #D6CFC0` border, `0px` radius, `16px` padding.
- **Meals Matrix Cells:** `1px solid #D6CFC0` bordered monospace cells (`tabular-nums`), sticky left member column (`#FAF7F0`), `#1A1A1A` inverted header on today's column, `#F3EEE3` muted fill on past locked dates.

### Inputs / Fields
- **Style:** Bone Elevated (`#FAF7F0`) background, `1px solid #B7B7B7` border, `0px` radius, `10px 12px` padding, `16px` mobile font size to prevent iOS Safari auto-zoom.
- **Focus:** Border snaps to `#1A1A1A` with `2px solid #C23A2A` focus-visible ring.

### Navigation
- **Top Header:** `.tick-bar` top edge, `1px solid #1A1A1A` bottom rule, uppercase rubric kicker (`§ MANAGER`), `Georgia` mess title, and compact `Switch Mess` / `Log out` controls.
- **Bottom Bar (Mobile):** Fixed 5-column bar (`HOME`, `MEALS`, `BAZAR`, `MONEY`, `HISTORY`) with `2px solid #1A1A1A` top rule, `#FAF7F0` surface; active tab inverts to `#1A1A1A` fill with `#FAF7F0` text and a `2px` top `#C23A2A` rubric accent.

## Do's and Don'ts

### Do:
- **Do** enforce `0px` border-radius on every plate, button, badge, cell, and input (`--radius-none: 0px`).
- **Do** format all BDT amounts to 2 decimal places and meal counts in `tabular-nums` monospace (`+340.50 BDT`, `1/1`).
- **Do** pair `#1A1A1A` inverted data strips with warm `#F3EEE3` / `#FAF7F0` paper surfaces to preserve daylight comfort.
- **Do** keep form inputs at `16px` (`1rem`) on mobile so iOS Safari never zooms on focus.

### Don't:
- **Don't** add `rounded-*` classes, drop shadows (`shadow-sm`), or backdrop blurs.
- **Don't** render full-screen `#000000` dark canvases everywhere—keep inversion scoped to data strips, active tabs, and critical bars.
- **Don't** use Rubric Vermilion (`#C23A2A`) for positive balances (use Moss Settled `#2B6A45`).
