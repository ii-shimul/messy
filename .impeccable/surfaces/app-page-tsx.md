---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["app/meals/page.tsx","app/members/page.tsx","app/messes/page.tsx","app/history/page.tsx"]
---

# Surface Brief: messy Operate Shell (`app/page.tsx`)

- **Scope & Mode**: `operate` (mobile-first daily mess dashboard and shared app shell across `/`, `/meals`, `/bazar`, `/money`, `/history`, `/members`, `/messes`).
- **Audience & Job**: Bangladesh roommates and mess managers toggling Lunch/Dinner whole-day, adding guest meals, reading Today's Cook Count aloud, checking Today's Shopper, and verifying live 2-decimal BDT balances.
- **Constraints**: Normalized BD phone (`8801XXXXXXXXX`), `Asia/Dhaka` whole-day editing with past-date Manager locks, integer paisa displayed to 2 decimals, no fabricated claims or stock photos.

## Direction contract

THESIS: Combine Centre-Rail's daylight bone-paper register with Datamatics Lattice's inverted solid data strips and monospace cellular precision so twice-daily meal switches, cook counts, and 2-decimal BDT math scan instantly on mobile.

OWN-WORLD: Unbleached bone ground (`#F3EEE3`), elevated warm paper (`#FAF7F0`), iron-black ink (`#1A1A1A`) and inverted solid `#1A1A1A` data strips (`#FAF7F0` text), slate secondary ink (`#6B6B6B`), hairline rules (`#D6CFC0` / `#B7B7B7`), rubric vermilion (`#C23A2A`) strictly on active detents/focus/locks, and moss (`#2B6A45`) for positive balances. Zero border-radius (`0px`), zero drop shadows, `Georgia` mess titles, uppercase small-caps sans labels, crisp `1px` tick-bar header rules, and tabular monospace data matrices.

STORY: Opening `messy` immediately surfaces today's inverted `COOK | SHOPPER | MONTH` data strip, lets the roommate flip Lunch or Dinner detents or add guests in one tap, shows dense tabular monthly meal matrices on `/meals`, and highlights Manager edit alerts in crisp inverted/bracketed bars.

FIRST VIEWPORT: Top hairline header with `1px` tick-bar accent, `§` rubric role tag, `Georgia` mess name, `Asia/Dhaka` date, and mess switcher / logout links; followed by the inverted `#1A1A1A` data strip (`COOK TODAY`, `SHOPPER`, `MONTH`), keyed register rows (`L` Lunch detent, `D` Dinner detent, `+ Add Guest` action, Manager edit-alert bracket), and a persistent 5-tab hairline bottom nav with inverted active tab.

FORM: Hybrid synthesis of `rw-centre-rail-reference-setting` and `ikeda-datamatics` (user-approved combination; `seed:4a3e03a615674aaf`).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
