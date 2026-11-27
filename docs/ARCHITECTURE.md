# Architecture — Smart Mess Management System

| | |
|---|---|
| **Version** | 1.0 (Draft), 27 Nov 2026 |
| **Based on** | `docs/PRD.md` |
| **Database** | `docs/DATABASE.md`, `database/schema.sql` |

---

## 1. মূল নীতি (Principles)

1. **হিসাবের একটাই উৎস।** মাসিক হিসাব Postgres-এর একটি Function (`compute_period`)-এ হয়। Live ড্যাশবোর্ড, Closing, Export সবাই এটাই ডাকে, তাই কোথাও আলাদা যোগ-ভাগ হয় না।
2. **Ledger, Balance নয়।** কোনো টেবিলে "ব্যালেন্স" কলাম হাতে লেখা হয় না। ব্যালেন্স সবসময় লেনদেন থেকে হিসাব হয়। ভুল ঠিক করতে Void বা Adjustment, Delete নয় (IDEA §19.4)।
3. **নিরাপত্তা Database-এ।** কে কী দেখবে বা বদলাবে তা Row Level Security (RLS) দিয়ে Postgres-এ চাপানো; UI শুধু সেটা মেনে চলে। কেউ API সরাসরি ডাকলেও নিয়ম ভাঙতে পারবে না।
4. **Closed মানে Snapshot।** Closing-এর সময় সেই মাসের হার, নিয়ম ও প্রত্যেকের Statement Versioned Snapshot হিসেবে জমা থাকে, তাই পরে নিয়ম বদলালেও পুরোনো Invoice বদলায় না।
5. **ছোট দল, কম খরচ।** ১৮–৩০ জন ব্যবহারকারী। Managed সার্ভিস ব্যবহার, নিজের সার্ভার নয়।

## 2. Tech Stack

| স্তর | পছন্দ | কেন |
|---|---|---|
| Frontend + Server | **Next.js 16 (App Router, Cache Components) + TypeScript** — `web/` ফোল্ডারে | Public সাইটের SEO-র জন্য SSR, Dashboard ও API একই প্রজেক্টে |
| UI | **Tailwind CSS + shadcn/ui**, Recharts | দ্রুত, পরিষ্কার ড্যাশবোর্ড; Table, Dialog, Form তৈরি অবস্থায় |
| Font | **Hind Siliguri** / Noto Sans Bengali (Google Fonts) | বাংলা ও Latin দুটোই সুন্দর |
| Database | **Supabase Postgres** (Region: Singapore `ap-southeast-1`) | বাংলাদেশের সবচেয়ে কাছে; RLS, Function, Trigger |
| Auth | **Supabase Auth**: Google, Facebook, Email+Password | IDEA §8-এর তিন পদ্ধতিই আছে |
| File | **Supabase Storage**: Public ও Private Bucket | ছবি, রসিদ, NID, Invoice PDF |
| Realtime | Supabase Realtime (ঐচ্ছিক) | মিল এন্ট্রি হলে খোলা ড্যাশবোর্ড আপডেট |
| Forms/Validation | React Hook Form + **Zod** | একই Schema Client ও Server-এ |
| Data fetching | Server Components + Server Actions; Client-এ TanStack Query | কম JS, দ্রুত মোবাইল |
| i18n | নিজস্ব `<L bn en>` কম্পোনেন্ট ও `.en` স্টাইল | বাংলা ও English একসঙ্গে দেখায়, ভাষা বদলানোর দরকার নেই, তাই next-intl লাগেনি |
| Excel / CSV | **ExcelJS** / Papaparse | `excel/` টেমপ্লেটের ফরম্যাট |
| PDF | HTML → PDF: **Headless Chromium** (`puppeteer-core` + `@sparticuz/chromium`) | বাংলা যুক্তাক্ষর ঠিকঠাক (§7) |
| Email | **Resend** | Free Tier যথেষ্ট |
| Scheduler | Vercel Cron → API route (অথবা Supabase `pg_cron`) | দৈনিক রিমাইন্ডার, Missed Duty |
| Hosting | **Vercel** (Frontend), Supabase (Backend) | দুটোরই Free/Hobby Tier এই আকারে যথেষ্ট |
| Testing | **Vitest** (হিসাব), **Playwright** (E2E), pgTAP/SQL টেস্ট | হিসাবের নির্ভুলতা সবচেয়ে জরুরি |

> **বিকল্প:** Laravel + MySQL ধরনের Self-hosted স্ট্যাক সম্ভব, কিন্তু Auth, Storage, RLS, Backup সব নিজে বানাতে হতো। ছোট দলের জন্য Supabase + Vercel কম খরচে বেশি নিরাপদ।

## 3. সিস্টেম চিত্র (System Diagram)

```mermaid
flowchart LR
  subgraph Users
    V[Visitor<br/>Mobile/Desktop]
    M[Member]
    MG[Managers / Admin]
  end

  subgraph Vercel["Vercel — Next.js"]
    PUB["Public Site<br/>(SSR/ISR)"]
    DASH["Dashboard<br/>(Server Components)"]
    SA["Server Actions<br/>+ API routes"]
    PDF["PDF/Excel Export<br/>(Chromium, ExcelJS)"]
    CRON["Cron routes"]
  end

  subgraph Supabase
    AUTH["Auth<br/>Google · Facebook · Email"]
    PG[("Postgres<br/>Tables · RLS · Views<br/>compute_period · close_period<br/>Audit triggers")]
    ST[("Storage<br/>public · private")]
    RT["Realtime"]
  end

  EMAIL["Resend<br/>Email"]

  V --> PUB
  M --> DASH
  MG --> DASH
  PUB -->|anon key, public views| PG
  DASH --> SA
  SA -->|user JWT → RLS| PG
  SA --> ST
  DASH --> AUTH
  PDF --> PG
  PDF --> ST
  CRON --> SA
  SA --> EMAIL
  PG --> RT --> DASH
```

## 4. Module বিভাজন

```
Public            Home · About · Members · Gallery · Contact · Apply
Identity          Auth · Profile · Roles & Terms
Period            Months · Edit window · Close / Reopen · Snapshots
Meals             Meal register · Guest meals · Rice register
Market            Market days · Shoppers · Items (42 list) · Rotation
Accounts          Deposits · Shared expenses / bills · Fines · Charges · Adjustments
                  Statements · Invoices (versioned) · Cashbook · Handover
Duties            Toilets · Cleaning schedule · Rotation
Funds             Development fund
Engagement        Notices / Ticker · Events · Feast · Notifications
Admin             Settings · Audit log · Reports · Exports
```

প্রতিটি Module-এর নিজস্ব ফোল্ডার: UI, Server Actions, Zod Schema, Query একসাথে।

## 5. প্রজেক্ট কাঠামো (Folder Structure)

```
alif-chatrabas/
web/src/   (বাস্তবায়িত কাঠামো; নিচেরটা পরিকল্পনা)
├─ app/
│  ├─ (no locale segment)
│  │  ├─ (public)/              # Home, about, members, gallery, contact, apply
│  │  ├─ (auth)/login/
│  │  └─ (dashboard)/dashboard/
│  │     ├─ page.tsx            # role-aware overview
│  │     ├─ meals/  market/  deposits/  expenses/  fines/  rice/
│  │     ├─ period/[id]/        # final statement, close/reopen
│  │     ├─ duties/  members/  rooms/  notices/  gallery/
│  │     ├─ cashbook/  fund/  reports/  audit/  settings/
│  │     └─ me/                 # personal dashboard & invoices
│  └─ api/
│     ├─ export/[periodId]/[format]/route.ts   # csv | xlsx | pdf
│     ├─ invoice/[id]/pdf/route.ts
│     └─ cron/daily/route.ts
├─ modules/<module>/{actions.ts, queries.ts, schema.ts, components/}
├─ lib/
│  ├─ supabase/{server.ts, client.ts, admin.ts}
│  ├─ i18n/  (messages/bn.json, en.json)
│  ├─ calc/  (TypeScript mirror of compute_period — for previews & tests)
│  └─ export/{xlsx.ts, csv.ts, pdf.ts, templates/}
├─ components/ui/               # shadcn
├─ supabase/
│  ├─ migrations/               # from database/schema.sql
│  ├─ seed.sql
│  └─ tests/                    # SQL tests for compute_period
└─ tests/ (vitest, playwright, fixtures/excel-sample.json)
```

> Next.js 16-এ Middleware-এর নাম **Proxy** (`src/proxy.ts`)। Cache Components চালু থাকায় প্রতিটি ডাইনামিক পেজ `<Suspense>`-এর ভেতরে রেন্ডার হয়।

## 6. Authentication ও Authorization

```mermaid
sequenceDiagram
  participant U as User
  participant N as Next.js
  participant A as Supabase Auth
  participant DB as Postgres (RLS)
  U->>N: Login (Google/Facebook/Email)
  N->>A: OAuth / password
  A-->>N: Session (JWT, user.id)
  N->>DB: link_member_by_email() (first login)
  DB-->>N: member_id or null
  alt not linked
    N-->>U: "অনুমোদনের অপেক্ষায়" page
  else linked
    N->>DB: my_roles()
    N-->>U: Role-aware dashboard
  end
```

- `members.user_id` → `auth.users.id`। একজন সদস্যের একটাই লগইন অ্যাকাউন্ট।
- Role ও মেয়াদ `role_assignments`-এ (শুরু ও শেষ তারিখ)। Meal Manager মাসভিত্তিক, তাই `billing_periods.meal_manager_id`-এ।
- RLS Helper: `current_member_id()`, `has_role(role)`, `is_admin()`, `can_edit_period(period_id)`।
- **Edit Window** `can_edit_period`-এ: Admin সবসময় পারে; বাকিরা পারে যদি মাস `open` থাকে, মাসটি চলতি বা আগের মাস হয় (Settings: `manager_edit_window_months`), এবং সে ওই মাসের Meal Manager, Monitor বা Online Manager হয়।
- Server-side গোপন কাজ (যেমন PDF Storage-এ রাখা) `service_role` key দিয়ে, শুধু Server-এ। Client-এ কখনো নয়।
- সদস্যের নিজের কাজ (দায়িত্ব সম্পন্ন, নিজের বাজার সম্পন্ন, প্রোফাইল Edit) `SECURITY DEFINER` RPC দিয়ে, যাতে শুধু অনুমোদিত কলাম বদলায়।

## 7. হিসাব ইঞ্জিন, Closing ও Export

### 7.1 Live হিসাব
`compute_period(period_id)` প্রত্যেক সদস্যের একটি সারি দেয়: প্রারম্ভিক, জমা, মিল, বিলযোগ্য মিল, গেস্ট, মিল রেট, খরচ, ব্যালেন্স, চাল। ড্যাশবোর্ড প্রতিবার এটাই ডাকে (১৮ জন × ৩১ দিন, তাই খুব দ্রুত)। `lib/calc` একই নিয়মের TypeScript রূপ, শুধু Form-এর Preview ও টেস্টের জন্য। টেস্ট দুটোর ফলাফল মিলিয়ে দেখে।

### 7.2 Closing প্রবাহ

```mermaid
sequenceDiagram
  participant MM as Meal Manager
  participant N as Next.js
  participant DB as Postgres
  participant ST as Storage
  MM->>N: "মাস Close করুন"
  N->>DB: period_close_checklist(period)
  DB-->>N: warnings (missing days, pending market, unpaid bills)
  MM->>N: Confirm
  N->>DB: close_period(period, reason)
  Note over DB: in one transaction:<br/>lock period → snapshot rates (version n)<br/>insert member_statements v n<br/>insert invoices v n<br/>audit 'close'
  DB-->>N: invoice ids
  N->>ST: render each invoice HTML → PDF (Chromium), upload private/invoices/
  N->>DB: set invoices.pdf_path
  N-->>MM: Done + notify members
```

- **Reopen:** শুধু Admin, কারণ বাধ্যতামূলক। অবস্থা `reopened`; Admin Edit করবে; আবার `close_period` → Version n+1। আগের Version `is_current=false` হয়ে থেকে যায়।
- **পরের মাসে প্রভাব:** পরের মাস Open থাকলে প্রারম্ভিক ব্যালেন্স Live হিসাবে নিজে থেকে বদলায়। Closed থাকলে সেই মাসে "পুনরায় Close প্রয়োজন" Flag (`billing_periods.needs_reclose`) বসে।

### 7.3 Export
| Format | কীভাবে |
|---|---|
| CSV | `compute_period` → UTF-8 BOM সহ CSV (Excel-এ বাংলা ঠিক দেখায়) |
| Excel | ExcelJS দিয়ে `excel/` টেমপ্লেটের মতো শিট: হেডার (মেস, মাস, Manager, তারিখ), চূড়ান্ত হিসাব, মিল গ্রিড, জমা, বাজার, অতিরিক্ত, জরিমানা, চাল |
| PDF | Next.js-এ প্রিন্ট-উপযোগী HTML পেজ → Headless Chromium → A4 Landscape PDF |

> **কেন Chromium?** `react-pdf`/`pdfkit`-এর মতো লাইব্রেরি বাংলা যুক্তাক্ষর (ক্ষ, ন্ত্র, স্ত) ঠিকমতো জোড়া দিতে পারে না। Browser-এর Text Engine পারে। Vercel Function-এ সমস্যা হলে বিকল্প: Supabase Edge-এর বাইরে ছোট একটি PDF সার্ভিস (Cloud Run), অথবা Browser-এর `window.print()`।

## 8. Storage

| Bucket | Public? | কী থাকে | Path |
|---|---|---|---|
| `public` | হ্যাঁ | প্রোফাইল ছবি, গ্যালারি, Hero ছবি | `members/{id}/avatar.jpg`, `gallery/{album}/{file}` |
| `private` | না (Signed URL, ১০ মিনিট) | NID, রসিদ, বিলের ছবি, Invoice PDF | `nid/{member}/…`, `receipts/{period}/…`, `invoices/{period}/{no}-v{n}.pdf` |

Storage-এর RLS: `private/nid/*` শুধু Admin; `receipts/*` লগইন করা সদস্য পড়তে পারবে, লিখবে Manager; `invoices/*` সংশ্লিষ্ট সদস্য ও Manager।

## 9. Realtime, Cron ও Notification
- **Cron (প্রতিদিন সকাল ৭টা BD সময়):**
  - তারিখ পার হওয়া `assigned` টয়লেট বা বাজারের দায়িত্ব → `missed`
  - পরের দিনের দায়িত্বের রিমাইন্ডার (In-App + Email)
  - বিলের শেষ তারিখ ৩ দিন আগে রিমাইন্ডার
  - মেয়াদ শেষ হওয়া নোটিশ লুকানো (Query-তেই, Cron লাগে না)
- **Notification:** `notifications` টেবিল (In-App Bell) + Email (Resend)। প্রতিটি ধরন Settings থেকে বন্ধ করা যায়।
- **Realtime:** মিল ও বাজার টেবিলে Subscribe; খোলা "আজকের মিল" পেজ নিজে থেকে রিফ্রেশ।

## 10. i18n ও UI নির্দেশনা
- `<Label bn="মোট জমা" en="Total deposit" />`: বাংলা বড়, নিচে বা পাশে ছোট ধূসর English। মেনু, টেবিল হেডার, ফর্ম লেবেল সব জায়গায় একই Component।
- সংখ্যা: `Intl.NumberFormat('bn-BD')` (৳ ১,২৩৪) অথবা English অঙ্ক। Settings থেকে বাছাই, Default English অঙ্ক (খাতা ও Excel-এর সঙ্গে মিল রাখতে)।
- তারিখ: `dd/mm/yyyy`; মাসের নাম বাংলায়।
- রঙ: পাবে = সবুজ, দিবে = লাল, সঙ্গে সবসময় লেখা থাকবে।
- Mobile-first: নিচে Tab Bar (হোম · মিল · বাজার · হিসাব · আমি); Desktop-এ Sidebar।

## 11. নিরাপত্তা চেকলিস্ট
- সব টেবিলে RLS চালু; কোনো টেবিল RLS ছাড়া নয় (Migration টেস্ট এটা যাচাই করবে)।
- `anon` শুধু Public View পড়তে পারে (`public_member_cards`, `public_home_stats`, `public_notices` …), কোনো Base Table নয়।
- আর্থিক টেবিলে `DELETE`-এর অনুমতি নেই; Void করা যায় কারণ সহ।
- `audit_log` শুধু Trigger লিখতে পারে; কারও `UPDATE`/`DELETE` অনুমতি নেই।
- Contact ও আবেদন ফর্মে Rate Limit + Honeypot (Bot ঠেকাতে)।
- Supabase-এর দৈনিক Backup + মাসিক `pg_dump` Private জায়গায়।

## 12. Environment ও Deployment
| Env | ব্যবহার |
|---|---|
| Local | `supabase start` (Docker) + `next dev`; Seed: ১৮ সদস্য, ৪২ বাজার আইটেম, ৩ টয়লেট |
| Preview | প্রতিটি PR-এ Vercel Preview + Supabase Branch |
| Production | `main` Branch → Vercel; Migration `supabase db push` |

Secrets: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (শুধু Server), `RESEND_API_KEY`, `CRON_SECRET`।

## 13. টেস্ট কৌশল
1. **Golden test (সবচেয়ে জরুরি):** `excel/mess-monthly-hisab-sample.xlsx`-এর ইনপুট DB-তে Seed → `compute_period` → Excel-এর ফলাফলের সঙ্গে প্রতিটি সংখ্যা মিলবে (মিল রেট ৪৭.০৯, প্রত্যেকের ব্যালেন্স…)।
2. RLS টেস্ট: Member অন্যের ব্যক্তিগত তথ্য পড়তে পারে না; Manager Closed মাসে লিখতে পারে না; Edit Window-এর বাইরে লিখতে পারে না।
3. Close → Reopen → Close করলে Version ২ তৈরি হয়, Version ১ অপরিবর্তিত থাকে।
4. E2E (Playwright): মোবাইলে মিল এন্ট্রি, বাজার সম্পন্ন, জমা, Close, Invoice ডাউনলোড।

## 14. বাস্তবায়নের ক্রম (Phase 1)
1. Repo + Next.js + Supabase setup, i18n, Auth, Layout
2. Schema migration + seed + RLS টেস্ট
3. সদস্য ও Role; মাস খোলা
4. মিল, গেস্ট, চাল রেজিস্টার (মোবাইল এন্ট্রি সহ)
5. বাজার (৪২ আইটেম), জমা, অতিরিক্ত, জরিমানা
6. `compute_period` + চূড়ান্ত হিসাব পেজ + Golden Test
7. Close/Reopen, Statement, Invoice PDF, CSV/Excel/PDF Export
8. টয়লেট তালিকা, নোটিশ ও Ticker, Public Home/Members/Contact
9. Audit Log পেজ, Production Deploy, খাতার পাশাপাশি এক মাস চালানো
