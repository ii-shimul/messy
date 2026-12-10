<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guide (`messy`)

Multi-tenant SaaS mobile-first web app (PWA) for Bangladesh shared messes. Roadmap lives in `PLAN.md`.

## Toolchain & Commands

- **pnpm path**: Always prefix commands with `export PATH="$HOME/.local/share/pnpm/bin:$PATH"`.
- **Verification gate** (run after code edits):
  ```bash
  export PATH="$HOME/.local/share/pnpm/bin:$PATH"
  pnpm exec next typegen && pnpm exec tsc --noEmit && pnpm lint && npm run build
  ```
- **Database** (NeonDB PostgreSQL + Drizzle ORM):
  - `pnpm db:push` pushes `db/schema.ts` changes using `DATABASE_URL_UNPOOLED`. Never drop or reset live NeonDB data; clean up only rows created by your own smoke tests.
  - `pnpm db:seed` runs `db/seed.ts`.
  - Neon CLI is invoked via `npx neon@latest`.
- **Design verification**:
  - Run `/home/bax/.gemini/config/skills/impeccable/scripts/impeccable detect --json app/ components/` after UI edits — output must be `[]`.

## Architecture & Multi-Tenant Invariants

- **Tenant isolation**: All 14 PostgreSQL tables in `db/schema.ts` are scoped by `mess_id`. Every tenant query and mutation must filter explicitly by `mess_id`.
- **Auth & authorization (`lib/auth.ts`)**:
  - Server Components use `React.cache()`-wrapped `requireMessContext()` / `requireMessManager()` (single JOIN across `users`, `mess_members`, `messes`).
  - Server Actions must accept an explicit `messId` and enforce `requireActionMessMember(messId)` / `requireActionMessManager(messId)` (uncached single JOIN). Never trust client-supplied `userId` or role flags.
- **Transactional auditability**: Every data mutation runs inside `db.transaction(...)` and inserts an immutable entry into `audit_logs` via `recordAuditLog` (`db/audit.ts`).
- **Domain rules**:
  - **Money**: Store amounts as integer **paisa** (`1 BDT = 100 paisa`). Never use floats; render to 2 decimals. Month close settles balances to `0` (`PLAN.md`).
  - **Phone numbers**: Normalize all Bangladesh phones to canonical `8801XXXXXXXXX` via `lib/phone.ts`.
  - **Time & meal edits**: All dates use `Asia/Dhaka` (`lib/time.ts`). Whole-day meal editing is open for today and future dates; past dates are locked for members (Managers can edit open months).
- **Database driver split**: Runtime uses pooled `DATABASE_URL` via the lazy `Proxy` in `db/index.ts`; Drizzle Kit (`drizzle.config.ts`) uses `DATABASE_URL_UNPOOLED`.

## Next.js 16 & React 19 Performance Conventions

- `cacheComponents: true` and `partialPrefetching: true` are enabled in `next.config.ts`. `app/(app)/layout.tsx` holds persistent `AppHeader` + prefetched `BottomNav`; `requireMessContext()` uses `"use cache: private"` (`cacheLife("messData")`, 30s client stale) + `getCachedDhakaToday()` for instant tab switches, while `getOptionalUser()` still uses `await connection()` for `/login`, `/signup`, `/messes`, `/invite/[token]`. Keep `cookies()`, `headers()`, `searchParams`, and DB queries inside `<Suspense>` boundaries.
- Cache mess-scoped reads with `"use cache"`, `cacheLife("messData")`, and tags from `lib/cache-tags.ts`. Invalidate immediately in Server Actions with `updateTag(...)` (read-your-own-writes) and in Route Handlers with `revalidateTag(tag, { expire: 0 })`.
- Never call `Date.now()` or `new Date()` directly inside React render bodies (`react-hooks/purity` ESLint rule); compute timestamps inside async helpers outside JSX/render paths.
- Keep Client Components small: use `useOptimistic` + `useTransition` for frequent switches, isolate interactive form state into dedicated child components so typing does not re-render parent tables, hoist static constants/SVGs outside render, and use `.cv-auto` (`content-visibility: auto`) on long activity/audit lists.

## Design System (`DESIGN.md` / `.impeccable/`)

- Locked visual world: **Centre-Rail Reference + Datamatics Lattice**. Check `PRODUCT.md`, `DESIGN.md`, and `.impeccable/` before adding UI.
- Key tokens: bone paper `#F3EEE3`, elevated surface `#FAF7F0`, iron black `#1A1A1A` (rules & inverted data strips), rubric vermilion `#C23A2A` (active detents & primary actions), moss `#2B6A45` (settled/positive state).
- Strict rules: `0px` border radius (no `rounded-*`), zero shadows (`shadow-*`) or gradients, `11px` (`text-[11px]`) minimum label size, `16px` (`text-base`) inputs on mobile to prevent iOS zoom, no eyebrow/kicker labels above page/section headings.

## Library & Runtime Gotchas

- `web-push@4`: ESM named exports only (`import { sendNotification, setVapidDetails } from "web-push"`).
- `zod@4`: validation error array is `.issues` (not `.errors`).
- Fonts use system Georgia / sans / monospace stacks in `app/globals.css` (do not use `next/font/google` for offline build reliability).
- `/api/cron/daily-meals` supports `GET` and `POST` authenticated via `Authorization: Bearer $CRON_SECRET`.
- PWA shell & Web Push are unified in `public/sw.js` (never caches `/api/*`, `/login`, `/signup`, `/invite/*`); offline mutations queue per `(userId, messId)` in Dexie (`lib/offline-db.ts`) and replay idempotently via `POST /api/sync` with LWW field timestamps + `offline_created_at`.
- Never log, print, or commit secrets from `.env.local`.
