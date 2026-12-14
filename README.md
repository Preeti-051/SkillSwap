# SkillSwap — Peer Skill Exchange & Time-Credit Ledger

> **Teach one hour. Learn one hour. Keep every credit honest.**

- **Live Website:** https://skillswap-three-roan.vercel.app
- **Student Roll Number:** `2601040015` (displayed on the header & landing stage via [`src/config/appConfig.ts`](./src/config/appConfig.ts))
- **Demo Members:** Preeti Devi (default), Aditya Parmae, Sarthak Patel, Priya Devi

## Implemented Features
1. **Skill Marketplace:** 14 fictional peer skill offers across 6 categories, combined search (title/mentor) + category pills + level filter + sorting (rating / credit cost), `Fully Booked` lock states, self-booking guard, deterministic category-based recommendations, and interactive spotlight/reel showcases.
2. **Credit Wallet & Reconciling Ledger:** 10 starting credits per member, event-derived balance (`10 + sum(ledger)`), live escrow & earned counters, platform-wide credit conservation proof (`40 CR Pool Conserved`), chronological ledger (`booking`, `refund`, `earning`), and CSV export.
3. **Session Booking Engine:** 7-day chronological slot picker (`1` learner per slot) enforcing all 5 booking blocks (insufficient credits, past/taken slot, 3 active booking cap, overlapping session time, self-booking) with immediate credit deduction and unique Booking IDs (`BK-XXX`).
4. **My Sessions:** Chronological learner bookings (`Booked`, `Completed`, `Cancelled`), live 2-hour cancellation refund policy (`100%` if ≥2h before start; `50%` rounded down if <2h), automatic slot reopening, and single-use `1–5` star rating for completed sessions updating offer averages.
5. **Mentor Desk:** Validated offer creation (`1–5` credits, `30/60` min, ≥1 future slot within 7 days), chronologically sorted incoming bookings, post-start completion transferring credits to mentor wallet, and blocks on pre-start or cancelled completion.
6. **Persistence & Demo Controls:** Automatic `localStorage` persistence (`skillswap_ledger_v2`) surviving page refresh, persistent 4-member switcher, and one-click `Reset Demo`.

## Local Scripts
- `npm install` — Install dependencies
- `npm run dev` — Run local development server
- `npm test` — Execute Vitest suite covering all 14 official self-test scenarios + persistence
- `npm run build` — Type-check and build static bundle into `dist/`

## Notes & Clarifications
- **Client-side storage:** Runs fully sign-in-free via `localStorage` (no backend required).
- **Post-start cancellations:** Cancelling a `Booked` session after its scheduled start time has already passed is blocked (`only the mentor can mark it completed`).
- **Time-anchored demo fixtures:** Seeded demo timestamps are anchored dynamically relative to initialization/reset time (`Date.now()`).
