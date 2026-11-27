# আলিফ ছাত্রাবাস — Web app

Next.js 16 (App Router, Cache Components) + Supabase. Design and rules: `../docs/PRD.md`, `../docs/ARCHITECTURE.md`, `../docs/DATABASE.md`.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # calc engine vs. the Excel golden sample
npm run typecheck
npm run build
```

Without `.env.local` the app runs in **demo mode**: every page shows a yellow "ডেমো ডেটা" banner, data is generated for the 18 real members, and nothing is saved.

## Supabase

Connected: project `alif-chatrabas` (`akbtfpewucnncvoodpcq`, Singapore). All files in `supabase/migrations/` are applied; `.env.local` holds the URL and publishable key (not committed).

For a fresh project: run every file in `supabase/migrations/` in order, then copy `.env.example` to `.env.local`.

Still to do in the Supabase dashboard:

1. Authentication → Providers: enable Email, Google, Facebook. Redirect URL: `<site>/auth/callback`.
2. Give the first admin a role:
   `insert into role_assignments (member_id, role) select id, 'admin' from members where full_name = '<name>';`
   and set that member's email so their first login links automatically.

## What is built (Phase 1, part 1)

| Area | Where |
|---|---|
| Public home: today's khata, notice ticker, toilet schedule, month figures, electricity bill | `src/app/(public)/page.tsx` |
| Members, contact + seat application | `src/app/(public)/members`, `contact` |
| Login (Google, Facebook, email), first-login linking, pending page | `src/app/(public)/login`, `src/app/auth/callback`, `pending` |
| My account: running balance, breakdown, rice, duties | `src/app/dashboard/page.tsx` |
| Meal register (mobile tap entry, 0 → 1 → ½) | `src/app/dashboard/meals` |
| Monthly statement + CSV export | `src/app/dashboard/period` |
| Calc engine (mirror of `compute_period`) + golden test | `src/lib/calc` |

Next: market days, deposits, shared expenses, fines, rice register, close/reopen with invoices, Excel/PDF export, toilet duty management.
