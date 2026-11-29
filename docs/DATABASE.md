# Database Design — Smart Mess Management System

| | |
|---|---|
| **Version** | 1.0, 27 Nov 2026 |
| **Engine** | PostgreSQL 15+ on Supabase |
| **Schema file** | [`database/schema.sql`](../database/schema.sql): 40টি টেবিল, Function, RLS, Public View, Seed |
| **যাচাই** | লোকাল PostgreSQL 18-এ পুরো Schema চালানো হয়েছে; Golden Test ও RLS টেস্ট পাস (§9) |

---

## 1. নকশার নীতি

| নীতি | কীভাবে |
|---|---|
| ব্যালেন্স কখনো হাতে লেখা হয় না | `compute_period()` সব লেনদেন থেকে হিসাব করে; Closing-এ Snapshot |
| Hard Delete নেই (টাকার টেবিলে) | `voided_at` + `void_reason`; RLS-এ DELETE Policy নেই |
| মাসভিত্তিক Lock | প্রতিটি লেনদেনে `period_id`; `can_edit_period()` Edit Window চাপায় |
| Versioned ইতিহাস | `period_snapshots` → `member_statements` → `invoices` (v1, v2…), পুরোনো কখনো বদলায় না |
| মেয়াদভিত্তিক Role | `role_assignments(starts_on, ends_on)`: Current ও Previous Manager; একই Role-এ সময় ওভারল্যাপ নিষেধ (Exclusion Constraint) |
| সবকিছুর Audit | Trigger → `audit_log` (আগের ও পরের JSON); কেউ Edit করতে পারে না |
| গোপন তথ্য আলাদা | `member_private` (NID, ঠিকানা) শুধু Admin |
| Public-এর জন্য View | `anon` কোনো Base Table পড়ে না; শুধু `public_*` View |

## 2. ER Diagram (মূল অংশ)

```mermaid
erDiagram
  members ||--o| member_private : "sensitive"
  members ||--o{ role_assignments : "holds roles"
  members ||--o{ room_assignments : "lives in"
  rooms   ||--o{ room_assignments : ""
  rooms   ||--o{ room_rent_rates : "rent history"

  billing_periods }o--|| members : "meal_manager"
  billing_periods ||--o{ meal_entries : ""
  billing_periods ||--o{ guest_meals : ""
  billing_periods ||--o{ rice_entries : ""
  billing_periods ||--o{ market_days : ""
  billing_periods ||--o{ deposits : ""
  billing_periods ||--o{ shared_expenses : ""
  billing_periods ||--o{ fines : ""
  billing_periods ||--o{ member_charges : ""
  billing_periods ||--o{ balance_adjustments : ""
  billing_periods ||--o{ opening_balances : "first month"
  billing_periods ||--o{ period_snapshots : "v1, v2…"

  market_days ||--o{ market_shoppers : "who shops"
  market_days ||--o{ market_items : "42-item list"
  grocery_items ||--o{ market_items : ""
  expense_categories ||--o{ shared_expenses : ""

  period_snapshots ||--o{ member_statements : ""
  member_statements ||--|| invoices : ""
  invoices |o--o| invoices : "supersedes"

  members ||--o{ meal_entries : ""
  members ||--o{ deposits : ""
  members ||--o{ cleaning_duties : ""
  toilets ||--o{ cleaning_duties : ""
  cleaning_duties |o--o| cleaning_duties : "replaced_by"
```

## 3. টেবিল তালিকা

### 3.1 মানুষ ও Role
| টেবিল | কাজ | গুরুত্বপূর্ণ কলাম / নিয়ম |
|---|---|---|
| `mess_settings` | একটিই সারি: সব নিয়ম | `min_billable_meals`=14, `guest_meal_surcharge`=5, `manager_edit_window_months`=1, `feast_day_of_month`=14, `room_rent_enabled`, `receipt_required` |
| `members` | প্রত্যেক ব্যক্তি (বোর্ডার, মালিক, রাঁধুনি, স্টাফ) | `user_id`→auth, `status` active/past, `joined_on`/`left_on`, `show_contact_public` |
| `member_private` | NID, ঠিকানা, অভিভাবক | শুধু Admin (RLS) |
| `role_assignments` | Admin, Monitor, Online Manager, Dev Manager-এর মেয়াদ | Admin ছাড়া প্রতিটি Role-এ একসঙ্গে একজনই (`exclude using gist`) |

### 3.2 রুম
| টেবিল | কাজ |
|---|---|
| `rooms` | রুম নম্বর, ধারণক্ষমতা |
| `room_rent_rates` | ভাড়া + কার্যকর মাস (`effective_from` সবসময় মাসের ১ তারিখ); পুরোনো মাস বদলায় না |
| `room_assignments` | কে কবে থেকে কবে কোন রুমে; একজন একসঙ্গে এক রুমে |

### 3.3 মাস ও রেজিস্টার
| টেবিল | কাজ | নিয়ম |
|---|---|---|
| `billing_periods` | প্রতিটি মাস | `starts_on`/`ends_on` নিজে থেকে হিসাব হয়; `status` open/closed/reopened; `meal_manager_id`; `rice_used_pots` (ঐচ্ছিক); `needs_reclose` |
| `opening_balances` | খাতা থেকে আসার প্রথম মাসের প্রারম্ভিক টাকা ও চাল | |
| `meal_entries` | সদস্য × দিন | `lunch`, `night` ∈ {0, 0.5, 1}; PK (member, date) |
| `guest_meals` | গেস্ট মিল | কার গেস্ট, বেলা, সংখ্যা, নাম |
| `rice_entries` | চাল রেজিস্টার | দিনে ০–৩ |

### 3.4 বাজার
| টেবিল | কাজ |
|---|---|
| `grocery_items` | কাগজের ফর্মের ৪২টি আইটেম (Seed) |
| `market_days` | তারিখ, অবস্থা (planned/done/approved/missed), দুপুর ও রাতের মিল, অগ্রিম, প্রকৃত খরচ, ফেরত (Generated), রসিদ |
| `market_shoppers` | বাজারকারী (একাধিক হতে পারে), বদলির ইতিহাস `replaced_by_id` |
| `market_items` | সেদিনের আইটেম, পরিমাণ, মূল্য |

### 3.5 টাকা
| টেবিল | চিহ্ন | কাজ |
|---|---|---|
| `deposits` | জমা (+) | টাকা ও/বা চাল (পট), মাধ্যম, Transaction ID, প্রমাণ, `received_by` (Cashbook-এর জন্য) |
| `expense_categories` | | খালা, ওয়াইফাই, বিদ্যুৎ, গ্যাস, খড়ি, পরিষ্কার, পানি, মেরামত, পরিবহন, চাল, বিবিধ |
| `shared_expenses` | খরচ (সমান ভাগ) | Paid/Unpaid, শেষ তারিখ, বিলের ছবি → হোমপেজের বিদ্যুৎ বিল |
| `fines` | খরচ (ব্যক্তিগত) | কারণ সহ |
| `member_charges` | খরচ (ব্যক্তিগত) | রুম ভাড়া, Development Fee, অন্যান্য (যেমন গেস্টের বিলের ভাগ, PRD A5) |
| `balance_adjustments` | ± | ভুল সংশোধন: কারণ বাধ্যতামূলক |
| `cash_handovers` | | Manager → Manager; সিস্টেমের হিসাব বনাম আসলে দেওয়া টাকা, পার্থক্য, যাচাইকারী |
| `dev_fund_txns` | | Development Fund-এর আয় ও ব্যয় |

### 3.6 Closing-এর ফলাফল (শুধু Function লেখে)
| টেবিল | কাজ |
|---|---|
| `period_snapshots` | প্রতি Version-এ মাসের মোট বাজার, মোট মিল, মিল রেট, অতিরিক্ত, সদস্য সংখ্যা, সেই সময়ের নিয়ম (`rules` JSON) |
| `member_statements` | প্রতি Version-এ প্রত্যেক সদস্যের পুরো হিসাব (PRD §5-এর প্রতিটি সংখ্যা) |
| `invoices` | `AC-2026-11-0007-v2`, PDF path, `supersedes_id`, সংশোধনের কারণ |

### 3.7 দায়িত্ব, Feast, Public
| টেবিল | কাজ |
|---|---|
| `toilets`, `cleaning_duties` | T-1/T-2/T-3; অবস্থা assigned/done/missed/reassigned/cancelled; একই দিনে একটি টয়লেটে একজনই সক্রিয় |
| `feasts`, `feast_participants` | Feast ও খরচের নীতি (`meal_pool`/`equal_share`/`participants`) |
| `site_pages`, `notices`, `events` | About পেজ, নোটিশ ও Ticker, অনুষ্ঠান |
| `gallery_albums`, `gallery_media` | গ্যালারি |
| `contact_messages`, `membership_applications` | Public ফর্ম (anon শুধু Insert করতে পারে) |
| `notifications` | In-App বার্তা; নিজেরটাই দেখা যায় |
| `audit_log` | Append-only |

## 4. হিসাব Function: `compute_period(period_id)`

PRD §5-এর প্রতিটি সূত্র এক Query-তে। ধাপগুলো:

1. **roster**: মাসের কোনো অংশে উপস্থিত বোর্ডার; `full_month` = পুরো মাস ছিল কি না।
2. **opening**: `opening_balances` থাকলে সেটা, নইলে আগের মাসের `is_current` Statement-এর সমাপনী।
3. **base**: নিজের মিল (দুপুর + রাত), বিলযোগ্য মিল (`full_month` হলে ন্যূনতম ১৪), গেস্ট, চাল-মিল।
4. **tot/rates**:
   - মোট বাজার = done/approved বাজারের প্রকৃত খরচ
   - মিল রেট = ROUND(বাজার ÷ মোট মিল, 2)
   - জনপ্রতি অতিরিক্ত = ROUND(অতিরিক্ত ÷ সদস্য সংখ্যা)
   - প্রতি চাল-মিলে চাল
5. **calc**: প্রত্যেকের খরচ ও সমাপনী ব্যালেন্স।

প্রতিটি সারিতে মাসের মোটগুলোও থাকে, তাই ড্যাশবোর্ড একবার ডাকলেই সব পায়।

সংশ্লিষ্ট Function:

| Function | কে ডাকতে পারে | কাজ |
|---|---|---|
| `period_close_checklist(period)` | লগইন করা | Close-এর আগে সতর্কবার্তা |
| `close_period(period, reason)` | Admin / সেই মাসের Meal Manager | Snapshot + Statement + Invoice (নতুন Version), Lock, Audit |
| `reopen_period(period, reason)` | শুধু Admin | কারণ বাধ্যতামূলক |
| `complete_market_day(day, amount, receipts)` | নির্ধারিত বাজারকারী বা Manager | বাজার সম্পন্ন |
| `mark_cleaning_done(duty)` | নিজের দায়িত্ব, বা Staff | টয়লেট সম্পন্ন |
| `update_my_profile(...)` | সদস্য নিজে | শুধু অনুমোদিত কলাম |
| `link_member_by_email()` | প্রথম লগইন | Email মিলিয়ে Profile যুক্ত |
| `my_roles()` | লগইন করা | ড্যাশবোর্ডের মেনু ঠিক করতে |
| `public_current_meal_rate()` | যে কেউ | শুধু চলতি মিল রেট (পুরো `compute_period` anon-এর জন্য বন্ধ) |

## 5. Row Level Security সারাংশ

| টেবিল গ্রুপ | পড়া | লেখা |
|---|---|---|
| মিল, গেস্ট, চাল, বাজার, জমা, অতিরিক্ত, জরিমানা, চার্জ, সমন্বয় | লিঙ্ক করা সব সদস্য (স্বচ্ছতা) | `can_edit_period(period_id)`; টাকার টেবিলে DELETE নেই |
| Snapshot, Statement, Invoice, মাস, Role, রুম | সব সদস্য | Admin (বা Function) |
| `member_private`, `audit_log` (পড়া) | Admin (Audit: Monitor-ও) | কেউ না (Audit শুধু Trigger) |
| `cleaning_duties` | সব সদস্য | Staff; সদস্য RPC দিয়ে নিজেরটা |
| Notices, Events, Gallery, Pages | Public (প্রকাশিতগুলো) | Admin/Monitor/Staff |
| Contact, Application | Admin/Monitor | anon শুধু Insert |

`can_edit_period(p)` = Admin, **অথবা** (মাস `open` + মাসটি চলতি বা আগের মাস + ব্যবহারকারী ওই মাসের Meal Manager, Monitor বা Online Manager)।

## 6. Public View (anon)
`public_member_cards` (ফোন/ইমেইল শুধু সদস্য অনুমতি দিলে), `public_manager_history` (Current আগে, Previous পরে), `public_cleaning_schedule`, `public_home_stats`, `public_today_market`, `public_electricity_bill`, `public_ticker`।

## 7. Seed (প্রথম Migration-এ)
- ১৮ জন সদস্য (`docs/toilet-cleaning.md`-এর ক্রমে), যোগদান ১ নভেম্বর ২০২৬ (আসল তারিখ পরে বসানো হবে)
- নভেম্বর ২০২৬ মাস
- ৩টি টয়লেট + ৫ নভেম্বর থেকে ১০ ডিসেম্বরের তালিকা (ছবির সঙ্গে হুবহু)
- বাজার ফর্মের ৪২টি আইটেম, ১১টি খরচের খাত

## 8. পরে বদলালে কোথায় হাত দিতে হবে
| সিদ্ধান্ত (PRD §9) | পরিবর্তন |
|---|---|
| A3/A4: ন্যূনতম মিল বা অতিরিক্ত ভাগের নিয়ম বদলালে | শুধু `compute_period`-এর `roster`/`base` CTE |
| A6: রুম ভাড়া চালু | মাস খোলার সময় `room_rent_rates` থেকে `member_charges(kind='room_rent')` তৈরি |
| A8: Feast-এর খরচ | `feasts.cost_policy` অনুযায়ী `market_days.is_feast` বাজার থেকে বাদ বা যোগ, অথবা `member_charges` |
| একাধিক মেস (P2) | প্রতিটি টেবিলে `mess_id` + RLS-এ শর্ত (একটি Migration) |

## 9. যাচাই (২৭ নভেম্বর ২০২৬)

লোকাল PostgreSQL 18-এ Supabase-এর `auth.uid()`, `anon` ও `authenticated` Role-এর সরল Stub (`database/tests/supabase_stub.sql`) দিয়ে:

| টেস্ট | ফলাফল |
|---|---|
| পুরো `schema.sql` লোড | ✅ কোনো Error নেই |
| **Golden Test**: Excel নমুনার সব ইনপুট DB-তে → `compute_period` বনাম Excel (৮ সদস্য × ১৫টি সংখ্যা + মিল রেট ৪৬.২৪, মোট মিল, অতিরিক্ত) | ✅ ০ অমিল |
| ন্যূনতম ১৪ মিল পূর্ণ-মাসের সদস্যে | ✅ |
| Meal Manager Close → Closed মাসে আর লিখতে পারে না | ✅ RLS আটকায় |
| Admin Reopen → Edit → Close: v2 তৈরি, v1 অপরিবর্তিত, Invoice `supersedes` | ✅ |
| সাধারণ সদস্য: জমা লিখতে পারে না, নিজের টয়লেট দায়িত্ব সম্পন্ন করতে পারে, অন্যেরটা পারে না | ✅ |
| প্রথম লগইনে Email মিলিয়ে Profile Link | ✅ |
| anon: `members` টেবিলে ০ সারি, `compute_period` নিষেধ, Public View কাজ করে | ✅ |

চালানোর নিয়ম: `database/tests/`-এর `supabase_stub.sql` ও তারপর `schema.sql` লোড করুন, তারপর `golden_test.py` চালান। Excel-এর মান পড়তে Windows-এ Excel ও `dump_final.ps1` লাগে।

> আসল Supabase প্রজেক্টে এখনো চালানো হয়নি। সেখানে `auth` Schema ও Role আগে থেকেই থাকে, তাই Stub বাদ দিয়ে শুধু `schema.sql` চালাতে হবে।

## 10. Migration 0002 — মেসের নিয়মাবলী (28 Nov 2026)

ফাইল: `web/supabase/migrations/20261128000000_mess_rules.sql`। এখন থেকে **`web/supabase/migrations/` ফোল্ডারই আসল সূত্র**; `database/schema.sql` হলো প্রথম Migration-এর কপি।

| যোগ হয়েছে | কাজ |
|---|---|
| `mess_settings`-এ নতুন কলাম | উন্নয়ন ফি ১,০০০; ন্যূনতম থাকা ৩ মাস; জরিমানা: বাজার ১০০, মিটিং ১০০, দেরিতে জমা ৫০, টয়লেট ৫০; জমার শেষ তারিখ ১০ (৳১,০০০) ও ২০ (আরও ৳২,২০০) |
| `mess_rules` | `/rules` পেজের নিয়মগুলো; ক্রম, লুকানো/দেখানো, Audit |
| `fines.rule_code`, `ref_date` | কোন নিয়মে জরিমানা; একই নিয়মে একই তারিখে দুবার জরিমানা হয় না |
| `rule_fine_candidates(period)` | নিয়ম ৫, ৯, ১১ অনুযায়ী প্রস্তাবিত জরিমানা (এখনো বসানো হয়নি এমন) |
| `impose_rule_fine(...)` | ম্যানেজার একটি প্রস্তাব নিশ্চিত করেন; RLS-এর Edit Window মানে |
| `charge_development_fee` Trigger + `open_period()` | নিয়ম ১: যোগদানের মাসে ৳১,০০০ চার্জ |
| `meal_manager_suggestions(year, month)` | নিয়ম ৩: আগের মাসে যোগ দেওয়া সদস্য আগে |
| `meal_stop_list(period)` | নিয়ম ১০: ব্যালেন্স ঋণাত্মক এমন সদস্য |
| `min_stay_warning(member, date)` | নিয়ম ২: ৩ মাসের আগে ছাড়লে সতর্কবার্তা |
| `mark_missed_duties()` | প্রতিদিনের Cron: তারিখ পার হওয়া দায়িত্ব "মিস" |
| `generate_cleaning_schedule(from, weeks)` | ন্যায্য টয়লেট Rotation: যে সবচেয়ে আগে করেছে সে আগে |

যাচাই (লোকাল PostgreSQL 18): দুটি Migration একসঙ্গে লোড, এবং প্রতিটি নিয়মের আচরণ পরীক্ষা করা হয়েছে (নতুন সদস্যে ৳১,০০০ চার্জ; ১০ ও ২০ তারিখের হিসাবে সঠিক সদস্যরা; টয়লেট মিসে প্রস্তাব, নিশ্চিত করলে আর প্রস্তাব নেই, দুবার বসানো যায় না; Rotation ক্রম; মাস খোলা; ৩ মাসের সতর্কবার্তা)।

## 11. Migration 0003 — নিরাপত্তা ও বাংলাদেশ সময় (28 Nov 2026)

ফাইল: `web/supabase/migrations/20261128010000_security_hardening.sql`। Supabase-এর Security Advisor-এর পরামর্শ অনুযায়ী:

- ডাটাবেসের সময় **Asia/Dhaka**: রাত ১২টা থেকে সকাল ৬টার মধ্যেও "আজ" ঠিক তারিখ দেখায়।
- ৭টি Public View বদলে Function করা হয়েছে (`public_home_stats()`, `public_member_cards()`, `public_cleaning_schedule()`, `public_today_market()`, `public_electricity_bill()`, `public_ticker()`, `public_manager_history()`)। এগুলো শুধু নিরাপদ কলাম ফেরত দেয়।
- লগইন ছাড়া কেউ শুধু ওই `public_*` Function আর RLS-এর তিনটি সহায়ক (`current_member_id`, `has_role`, `is_admin`) চালাতে পারে। বাকি সব Function শুধু লগইন করা ব্যবহারকারীর জন্য, এবং প্রতিটি নিজে অনুমতি যাচাই করে। Trigger Function সরাসরি কেউ চালাতে পারে না।

## 12. Supabase প্রজেক্ট (Production)

| | |
|---|---|
| প্রজেক্ট | `alif-chatrabas` (ref `akbtfpewucnncvoodpcq`), Region Singapore, ফ্রি প্ল্যান |
| Migrations | 0001 init, 0002 mess_rules, 0003 security_hardening: তিনটিই চালানো হয়েছে |
| Seed | ১৮ সদস্য, নভেম্বর ২০২৬ মাস, ১৩টি নিয়ম, ৪২টি বাজার আইটেম, ১৮টি টয়লেট দায়িত্ব |
| RLS | public schema-র সব টেবিলে চালু (যাচাই করা হয়েছে) |
| Security Advisor | ERROR ০; বাকি WARN ইচ্ছাকৃত (উপরে ব্যাখ্যা) |
| TypeScript types | `web/src/lib/supabase/database.types.ts`; Schema বদলালে আবার তৈরি করতে হবে |

## 13. Migration 0004 — দিনে সর্বোচ্চ ১ মিল (28 Nov 2026)

ফাইল: `web/supabase/migrations/20261128020000_half_meal_slots.sql`।

- `meal_entries.lunch` / `night` এখন শুধু 0 বা ½ (`mess_settings.slot_meal_value` = 0.5)। আগের ১৮টি এন্ট্রি রূপান্তরিত (খেয়ে থাকলে ½)।
- `guest_meals.count` = সেই বেলায় গেস্টের সংখ্যা (পূর্ণ সংখ্যা, প্রতি সদস্য-দিন-বেলায় একটি সারি); মিলের মান = count × ½।
- `save_meal_day(date, rows)`: একদিনের সবার দুপুর/রাত ও গেস্ট এক Transaction-এ সংরক্ষণ; RLS-এর অধীনে চলে।
- `public_home_stats()`: আজকের দুপুর/রাত "জন" হিসেবে (গেস্টসহ), মাসের মোট মিল নতুন এককে।
- লোকালে পরীক্ষিত: রূপান্তর, শুধু-দুপুর = ½, গেস্ট ½ মিল ও রেট+৳৫, আবার সংরক্ষণে গেস্ট প্রতিস্থাপিত হয় (দ্বিগুণ হয় না)।

## 14. Migration 0006 — profiles, storage, registration, gallery (`20261128040000_profiles_storage_gallery.sql`)

- `members.blood_group`, `members.home_address`; `update_my_profile(…10 args)` and `set_my_photo(path)` (path must be inside the caller's own folder).
- `member_private`: a member reads/writes only their own row (NID number, NID file, guardian); admin reads all.
- `public_member_cards()` shows phone/WhatsApp/email/blood group/home only when `show_contact_public`; `member_directory()` (signed-in members only) shows everything.
- Registration: `member_link_requests` + `unlinked_members()`, `request_member_link(member, note)`, `decide_member_link(request, approve)` (admin only).
- Storage buckets: `avatars` (public, 5 MB), `nid` (private, 5 MB, image/PDF), `gallery` (public, 15 MB, image/MP4). Files live under `<member_id>/…` (avatars, nid) or `<album_id>/…` (gallery); gallery writes are admin/monitor only.
- `public_gallery_albums()` lists published albums with cover and count.

## 15. Migration 0007 — manager assignment (`20261128050000_manager_assignment.sql`)

- `assign_role(role, member, from, note)` (admin only): monitor / online_manager / dev_manager. The previous holder's term ends the day before `from`; planned future terms are replaced; `member = null` leaves the role empty.
- `set_meal_manager(period, member)` (admin only): change a month's meal manager at any time.
- The `/dashboard/managers` page also opens the next month via `open_period` with a suggested meal manager.

## 16. Migration 0008 — bill copies, owner/khala, role requests (`20261128060000_bills_contacts_role_requests.sql`)

- Bucket `bills` (public, 8 MB, image/PDF) under `<shared_expense_id>/…`; managers upload via `set_bill_image(expense, path)` (`can_manage_bills()`: admin, monitor, online manager, this month's meal manager).
- `public_electricity_bills()` — every electricity bill with month, status and bill copy, for `/bills` and the home card.
- `mess_contacts` (owner / khala / other): admin and monitor edit; raw rows readable only by signed-in members; visitors use `public_mess_contacts()`, which hides a phone unless `show_phone`.
- `role_requests` + `request_role`, `cancel_role_request`, `decide_role_request(request, approve, from)` (admin only). Asking grants nothing. `member_link_requests.requested_role` carries the role chosen at registration; approving the link files a role request.
- Initial managers: monitor Manik and development manager Sagor from the 1st of the month; this month's meal manager Mujahid.

## 17. Migration 0009 — monitor powers, fixed meals per month, automatic deposit fines, emails (`20261128070000_auto_fines_emails_monitor.sql`)

- Order: admin > monitor > online manager > meal manager. `is_top()` = admin or monitor: appoint managers (including a new monitor), approve members and role requests, open months.
- `billing_periods.min_billable_meals` overrides the default 14 for one month (e.g. 13 or 12 when the khala missed days); `set_fixed_meals(period, meals)` by that month's meal manager, monitor or admin. `compute_period` uses it.
- Deposit fines (৳`fine_late_deposit`, 50): by day `deposit_due_day_1` (10) — last month's dues paid, and at least ৳`deposit_due_amount_1` (1000) on top; by day `deposit_due_day_2` (20) — max(fixed meals, meals eaten by then) × current meal rate + extra share. `auto_impose_deposit_fines()` runs nightly (pg_cron 00:30 Dhaka) and only for deadlines that passed in the last 3 days. A waived/cancelled fine is never proposed again for the same deadline. Switch off with `mess_settings.auto_deposit_fines`.
- `email_outbox` is filled by triggers (fine imposed, month closed with dues, login linked = welcome) and sent every 15 minutes by `send_pending_emails()` through the Resend API (pg_net). Needs Vault secrets `resend_api_key`, `email_from`, optional `site_url`; until then emails wait in the outbox.

## 18. Migration 0010 — privacy, approvals, room rent, contact info (`20261128080000_privacy_rent_site_info.sql`)

- Visitors no longer get the member list: `public_member_cards()` needs a linked member; `public_manager_history()` shows visitors only the monitor and online manager.
- Sign-ups can be approved by the admin, monitor or this month's meal manager (`can_approve_members()`).
- `mess_settings.location_text`, `contact_numbers` (jsonb list: label, number, whatsapp, public) and `logo_path` (gallery bucket, `site/…`); `public_site_info()` returns public numbers to visitors and all numbers to members; `update_site_info`, `set_site_logo` for admin/monitor.
- Room rent, kept by admin/monitor and separate from the meal account: `members.rent_amount`, `members.rent_mode` (`advance` pays the current month, `month_end` the previous month), due by `mess_settings.rent_due_day` (10). `rent_payments` ledger (void with reason). `rent_status()` (own row or everyone for admin/monitor) gives this cycle, lateness and older arrears since `rent_tracking_from`; `rent_board()` gives members a paid/unpaid list without amounts.
- Late rent fine `impose_rent_fine` (rule `late_rent`, ৳`fine_late_rent`) — manual by default; automatic only when `rent_fine_auto`. Nightly `rent_daily()` (pg_cron 00:40 Dhaka) queues reminder emails from 3 days before the due day and applies auto fines.
- `fines.rule_code` now also allows the 0009 deposit codes and `late_rent`.

## 19. Migration 0011 — full toilet rota on the website (`20261128090000_cleaning_overdue_public.sql`)

- `public_cleaning_schedule()` returns the whole current month for everyone (and the last 7 days), plus turns never done (`assigned`/`missed`) from the last 60 days, so the home page can show them in red.
- The members-only accounts page (`/accounts`, replaces `/bills`) reads the existing tables through RLS (`compute_period`, `shared_expenses`, `fines`, `market_days`, `deposits`); the proxy sends visitors to login.

## 20. Migration 0012 — remaining modules (`20261128100000_modules_grocery_cash_fund_rooms_feasts.sql`)

- Write access widened from admin to admin/monitor (`is_top()`) plus the owning role: grocery items, weekly menu and feasts (also this month's meal manager), cash handovers (meal manager may record his own), development fund (also the development manager), rooms and room assignments.
- New `weekly_menu (weekday 0–6, slot lunch|night, dishes)`.
- `dev_fund_summary()` (income, spent, balance) for members; `activity_log(table, limit, before)` for admin/monitor with the actor's name.
- Audit triggers added on the tables created after 0001 (rent, contacts, role/link requests, menu, rooms, feasts, grocery, notices, gallery).
- `cash_handovers.difference` is a generated column — never insert it.

## 21. Migration 0013 — rent cash/due, rent board, member flags (`20261128110000_rent_cash_due_receipts_flags.sql`)

- `rent_payments.status`: `paid` (cash received) or `due` (written down, paid later). Only `paid` counts in `rent_status_all`. `record_rent_payment(…, p_status)`; `mark_rent_paid(id, date)` turns a due entry into cash. Receipts: `/dashboard/rent/receipt/[id]` (own payment or admin/monitor, via RLS).
- `rent_month_board(year, month)` (members only): name, advance/month-end, paid or not, date, due entry, older months owed — no amounts. Shown as the "রুম ভাড়া" tab on `/accounts`.
- `member_flags()` (members only): rent due and toilet turns not done, shown as badges on member cards.

## 22. Migration 0014 — pre-launch hardening (`20261128120000_hardening_monitor_close.sql`)

- `close_period`: the monitor may close an open month too (admin, monitor, or that month's meal manager). Reopening stays admin-only.
- `pg_net` moved to the `extensions` schema (its functions stay in `net`); email sending verified after the move.
- Email trigger functions no longer callable over the API; `member_link_requests` read policy evaluates `auth.uid()` once per query.
- Indexes on the most-used foreign keys (deposits, fines, market shoppers, invoices, statements, gallery media, …).

## 23. Migration 0015 — loading screen setting, one-call viewer (`20261128130000_loader_names_viewer_context.sql`)

- `mess_settings.show_allah_names` (default on): the loading screen shows a random name of Allah / dhikr. Admin or monitor switches it in Dashboard → ওয়েবসাইট ও যোগাযোগ (`set_loader_names(p_on)`); `public_site_info()` now returns it.
- `viewer_context()`: links the account by e-mail (as `link_member_by_email()`) and returns member id, name, photo and `my_roles()` in one call — the dashboard layout used to make three round trips.

## 24. Migration 0016 — reliable e-mail (`20261128140000_reliable_email.sql`)

- `email_outbox` gains `attempts`, `next_try_at`, `confirmed_at`, `failed_at`. `send_pending_emails()` now runs **every minute**, sends 2 at a time (Resend free plan ≈ 2 requests/second), and first calls `check_email_results()`, which reads pg_net's answers: 2xx → `confirmed_at`; anything else → retried after 5, 10, 15, 20 minutes, then `failed_at` after 5 tries, with Resend's error kept in `error`.
- Admin/monitor set the Resend key, sender and site address from Dashboard → ওয়েবসাইট ও যোগাযোগ: `set_email_config()` writes them to Vault through `vault_put()` (not callable over the API). The key is never read back — `email_status()` returns only its last 4 characters.
- `email_log(p_limit)` lists recent e-mails with their state (queued / sending / sent / retry / failed); `send_test_email(p_to)` queues a test e-mail and sends it at once.
- Setup steps for Resend, Supabase SMTP, Google and Facebook: `docs/SETUP-EMAIL-LOGIN.md`.

## 25. Migration 0017 — Cloudinary image paths (`20261128150000_cloudinary_paths.sql`)

- Profile photos, gallery photos/videos and the logo upload straight from the browser to Cloudinary (cloud `x5dkvr1z`, unsigned preset `alif_upload`, folder `alif`; see `web/src/lib/cloudinary.ts`). The stored path is `cld:<image|video>/<public id>`; `publicUrl()` turns it into an `f_auto,q_auto,c_limit,w_…` delivery URL. Older paths still point at Supabase Storage.
- `set_my_photo()` and `set_site_logo()` accept `cld:image/…` paths. NID and bill photos stay private in Supabase.
- When a Cloudinary photo is replaced or removed, `deleteFromCloudinary()` (`web/src/lib/cloudinary-server.ts`) deletes it there too, using the server-only `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` (in `.env.local` and Vercel). Without them the file just stays on Cloudinary.

## 26. Migration 0021 — menu template fills the market lists (`20261129010000_menu_template_auto_market.sql`)

- `menu_template_items(day_no, slot, grocery_item_id, qty, unit, amount)`: `day_no` 0 = every day (salt, chilli, oil …), 1–7 = the weekly plan, 8 = the fixed-meal day (`mess_settings.fixed_meal_day`, default the 14th). Edited on Dashboard → গ্রোসারি ও মেনু. Seeded with a winter menu: lunch meat/fish alternate (4 meat, 3 fish), night the other or egg (egg once a week), 2 vegetables at lunch and 1 at night, potato daily, breakfast chickpeas or lentils.
- `menu_day_for(date)` picks the template day: the fixed-meal day, or the 7 days rotated by a per-week hash (lunch keeps alternating). `menu_for_date(date)` lists that day's items.
- `market_day_span(day)` = the dates a market day buys for (its date up to the day before the next market day, at most 4 days). `fill_market_from_menu(day)` writes the summed list into `market_items.planned_qty / planned_amount` while nothing has been bought on that day; `fill_period_markets(period)` does it for every planned market day from today on. The app calls it after making the schedule, adding or editing a market day, and from the "এ মাসের বাজারে প্রয়োগ করুন" button.
- The market sheet shows a "যা কিনতে হবে" column and the dishes per date; "তালিকা অনুযায়ী বসান" copies the plan into the bought columns; saving keeps planned lines.

## 27. Migration 0022 — join-request e-mails (`20261129020000_join_request_emails.sql`)

- `can_approve_members()` now also allows the online manager.
- `queue_email(...)` takes an optional button label and path.
- A new `member_link_requests` row e-mails every approver (`member_approvers()`: admin, monitor, online manager, this month's meal manager). Rejection e-mails the requester; approval sends the welcome e-mail, now worded "আপনার সদস্যপদ অনুমোদিত হয়েছে".

## 28. Migration 0023 — login accounts for the admin (`20261129030000_admin_accounts.sql`)

- `admin_list_accounts()` (admin/monitor): every login with provider, last sign-in, linked member and pending request.
- `admin_unlink_account(user)` frees the member profile; `admin_delete_account(user)` deletes the login from `auth.users` (members.user_id becomes null, requests cascade; ledger history stays). Never your own account; an admin's login only by an admin. Shown on Dashboard → সদস্য.


## 29. Backups

Daily encrypted backup by GitHub Actions (`.github/workflows/db-backup.yml`, 03:00 Dhaka, kept 90 days): `public` schema (data, functions, policies, grants), `auth.users`/`auth.identities` data, `storage.objects` records and the cron job list, encrypted with `BACKUP_PASSPHRASE`. Needs repo secrets `SUPABASE_DB_URL` (session pooler) and `BACKUP_PASSPHRASE`. Restore steps: `docs/BACKUP.md`.

## 30. Migration 0024 — rice per person (`20261129040000_rice_per_member.sql`)

- `members.rice_lunch_pots` / `rice_night_pots` (default 1 + 1, set with `set_rice_pots()`): rice used per day = the rice register if typed that day (now 0–6 pots), otherwise meals × the person's pots.
- `rice_overrides(period_id, member_id, opening_pots, deposit_pots, used_pots, note)`: the manager may type a person's month totals; empty = automatic. `compute_period()` uses them. Money totals are unchanged by this migration (checked before/after).

## 31. Migration 0025 — rice split by meal (`20261129050000_rice_lunch_night.sql`)

`rice_entries.lunch_pots` / `night_pots`: the meal page shows a rice row under each person (filled from their usual pots when a meal is ticked) and stores a day only when it differs from meals × pots; `count` stays the day total.

## 32. Migration 0026 — members report duties, managers approve, reminders (`20261129060000_duty_approval_reminders.sql`)

- Market: `compute_period()` counts only `approved` days. A shopper finishing (`complete_market_day`) leaves it `done` (waiting); a manager finishing approves at once. `reject_market_day()` sends it back. Existing `done` days were approved so no balance changed.
- Toilet: `report_cleaning_done(duty, date, toilet)` (the toilet actually cleaned goes to `cleaned_toilet_id`); `decide_cleaning(duty, approve)`; staff reports are approved at once.
- `queue_duty_reminders()` (cron `alif-duty-reminders`, 19:00 Dhaka) e-mails tomorrow's shoppers and cleaners. The bell shows today/tomorrow/day-after duties and, for managers, waiting approvals and overdue duties; new bell items play a short sound and vibrate.
