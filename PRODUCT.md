# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

University students and young working professionals sharing bachelor messes in Bangladesh, covering both daily mess members and rotating member-managers. The interface ships in English now, with Bangla localization planned for a later release.

## Product Purpose

`messy` is a multi-tenant SaaS web application replacing paper mess khatas and ad-hoc spreadsheets with live, paisa-exact meal-rate math, immutable audit accountability, and offline-capable daily tracking across mobile phones.

## Positioning

Purpose-built for Bangladesh shared messes rather than generic Western bill-splitters: normalized Bangladesh phone (`8801XXXXXXXXX`) authentication, multi-mess membership per account, per-mess WhatsApp invite links, whole-day Lunch/Dinner toggles with whole-number guest meals, mess-fund vs. personal-pocket bazar accounting, and transactional audit logs.

## Operating Context

Roommates check in on Android and iOS phones in `Asia/Dhaka` time (`UTC+6`) twice a day to toggle Lunch and Dinner or add guests, read today's total meal count aloud to the mess cook, check off shared shopping lists and log bazar costs on flaky mobile connections, and settle monthly balances offline so every new month starts at `0.00 BDT`.

## Capabilities and Constraints

- Multi-tenant architecture (`mess_id` isolated across 14 PostgreSQL tables on NeonDB) with public signup + mess creation (`/signup`) and mess switching (`/messes`).
- Integer paisa storage (`1 BDT = 100 paisa`) displayed to 2 decimal places (`Math.round` per member).
- Whole-day meal editing for members on today/future dates (`Asia/Dhaka`); past dates and closed months locked to the mess Manager.
- Transactional `audit_logs` tied to every write, plus in-app and Web Push Manager notifications on member meal edits.
- Daily midnight (`12:00 AM Asia/Dhaka` / `18:00 UTC`) automated meal entry via Vercel Cron (`POST /api/cron/daily-meals`).
- Offline-first PWA shell and field-level IndexedDB sync queue planned via Serwist and Dexie.js (Phase 5).
- Language: English UI now, Bangla support later (undecided timeline).
- Monetization: Free v1 (billing and member/mess limits deferred).
- No existing logo, brand palette, or binding visual assets.

## Evidence on Hand

- Implemented Phase 1 multi-tenant codebase (`app/signup`, `app/login`, `app/messes`, `app/members`, `app/invite/[token]`, `app/page.tsx`) and live NeonDB schema (`db/schema.ts`).
- No brand marks, customer logos, testimonials, or production usage metrics exist; future surfaces must not fabricate commercial claims.

## Product Principles

1. **Paisa-Exact Transparency**: Every meal edit, bazar entry, deposit, and bill split leaves a permanent audit record and resolves to exact 2-decimal BDT balances.
2. **Ten-Second Daily Flow**: Switching Lunch/Dinner, adding a guest, or checking today's shopper must happen cleanly in one thumb-friendly mobile screen.
3. **Zero-Friction Roommate Onboarding**: Invite roommates using only a Bangladesh phone number and a 48-hour WhatsApp link, whether they are new to `messy` or already belong to another mess.
4. **Resilient Under Poor Signal**: Core daily tracking must stay fast on budget mobile data and queue edits safely offline without duplicate records.

## Accessibility & Inclusion

Mobile-first touch targets sized for one-handed phone use, legible numerical alignment in bright outdoor and dim room lighting, semantic HTML labels and keyboard focus states, and clean copy structure ready for future Bangla translation.
