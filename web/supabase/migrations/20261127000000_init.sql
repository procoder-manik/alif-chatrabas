-- =============================================================================
-- Smart Mess Management System — আলিফ ছাত্রাবাস
-- PostgreSQL 15+ / Supabase schema  (v1, 2026-11-27)
-- Design doc: docs/DATABASE.md · Rules: docs/PRD.md §5
-- =============================================================================

create extension if not exists btree_gist with schema extensions;

-- -----------------------------------------------------------------------------
-- 0. Enums
-- -----------------------------------------------------------------------------
create type member_status   as enum ('active', 'past');
create type member_type     as enum ('boarder', 'owner', 'cook', 'staff');
create type period_status   as enum ('open', 'closed', 'reopened');
create type duty_status     as enum ('assigned', 'done', 'missed', 'reassigned', 'cancelled');
create type market_status   as enum ('planned', 'done', 'approved', 'missed', 'cancelled');
create type pay_method      as enum ('cash', 'bkash', 'nagad', 'rocket', 'bank', 'other');
create type bill_status     as enum ('paid', 'unpaid');
create type charge_kind     as enum ('room_rent', 'development_fee', 'other');
create type fund_txn_kind   as enum ('fee', 'contribution', 'expense', 'adjustment');
create type notice_priority as enum ('low', 'normal', 'high', 'urgent');
create type application_status as enum ('new', 'contacted', 'approved', 'rejected');
create type media_kind      as enum ('image', 'video');
-- Roles are text + CHECK (not enum) so they can be used in exclusion constraints.

-- -----------------------------------------------------------------------------
-- 1. Settings (single row)
-- -----------------------------------------------------------------------------
create table mess_settings (
  id                         smallint primary key default 1 check (id = 1),
  name_bn                    text not null default 'আলিফ ছাত্রাবাস',
  name_en                    text not null default 'Alif Chatrabas',
  address_bn                 text not null default 'মির্জাপুর, দিনাজপুর',
  phone                      text,
  map_url                    text,
  hero_image_path            text,
  min_billable_meals         numeric(5,1) not null default 14 check (min_billable_meals >= 0),
  guest_meal_surcharge       numeric(8,2) not null default 5 check (guest_meal_surcharge >= 0),
  manager_edit_window_months smallint not null default 1 check (manager_edit_window_months between 0 and 12),
  feast_day_of_month         smallint not null default 14 check (feast_day_of_month between 1 and 28),
  development_fee            numeric(10,2) not null default 0,
  room_rent_enabled          boolean not null default false,   -- PRD A6
  receipt_required           boolean not null default false,   -- PRD A15
  use_bangla_digits          boolean not null default false,
  updated_at                 timestamptz not null default now()
);
insert into mess_settings (id) values (1);

-- -----------------------------------------------------------------------------
-- 2. People
-- -----------------------------------------------------------------------------
create table members (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid unique references auth.users(id) on delete set null,
  full_name          text not null,                 -- as the user writes it, e.g. 'Fahim'
  full_name_bn       text,
  member_type        member_type not null default 'boarder',
  status             member_status not null default 'active',
  joined_on          date not null default current_date,
  left_on            date,
  photo_path         text,
  phone              text,
  whatsapp           text,
  email              text,
  education          text,
  institution        text,                          -- current institution / job title
  bio                text,
  socials            jsonb not null default '{}',   -- {"facebook": "...", "instagram": "..."}
  show_contact_public boolean not null default false,
  display_order      int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (left_on is null or left_on >= joined_on),
  check (status = 'active' or left_on is not null)
);
create index on members (status);
create unique index members_email_uq on members (lower(email)) where email is not null;

-- Sensitive data: admin only (IDEA §11.2)
create table member_private (
  member_id        uuid primary key references members(id) on delete cascade,
  nid_number       text,
  nid_photo_path   text,
  home_address     text,
  guardian_name    text,
  guardian_phone   text,
  updated_at       timestamptz not null default now()
);

-- Admin / Monitor / Online / Development manager terms (Meal manager lives on billing_periods)
create table role_assignments (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references members(id),
  role       text not null check (role in ('admin', 'monitor', 'online_manager', 'dev_manager')),
  starts_on  date not null default current_date,
  ends_on    date,
  note       text,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  -- only one Monitor / Online manager / Dev manager at a time (admins may be several)
  constraint one_holder_per_role exclude using gist (
    role with =, daterange(starts_on, ends_on, '[]') with &&
  ) where (role <> 'admin')
);
create index on role_assignments (member_id);

-- -----------------------------------------------------------------------------
-- 3. Rooms (Phase 2 billing, but structure from day one)
-- -----------------------------------------------------------------------------
create table rooms (
  id         uuid primary key default gen_random_uuid(),
  room_no    text not null unique,
  capacity   smallint not null check (capacity > 0),
  notes      text,
  is_active  boolean not null default true
);

create table room_rent_rates (
  room_id        uuid not null references rooms(id),
  effective_from date not null check (extract(day from effective_from) = 1),  -- first of a month
  monthly_rent   numeric(10,2) not null check (monthly_rent >= 0),
  created_by     uuid references members(id),
  created_at     timestamptz not null default now(),
  primary key (room_id, effective_from)
);

create table room_assignments (
  id        uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id),
  room_id   uuid not null references rooms(id),
  from_date date not null,
  to_date   date,
  check (to_date is null or to_date >= from_date),
  constraint one_room_at_a_time exclude using gist (
    member_id with =, daterange(from_date, to_date, '[]') with &&
  )
);

-- -----------------------------------------------------------------------------
-- 4. Billing periods (months)
-- -----------------------------------------------------------------------------
create table billing_periods (
  id               uuid primary key default gen_random_uuid(),
  year             smallint not null check (year between 2020 and 2100),
  month            smallint not null check (month between 1 and 12),
  starts_on        date generated always as (make_date(year, month, 1)) stored,
  ends_on          date generated always as ((make_date(year, month, 1) + interval '1 month - 1 day')::date) stored,
  meal_manager_id  uuid references members(id),
  status           period_status not null default 'open',
  rice_used_pots   numeric(8,2) check (rice_used_pots is null or rice_used_pots >= 0),  -- optional (PRD §5.3)
  needs_reclose    boolean not null default false,                                     -- PRD A13
  closed_at        timestamptz,
  closed_by        uuid references members(id),
  created_at       timestamptz not null default now(),
  unique (year, month)
);

-- First month migrated from the paper ledger (PRD A14)
create table opening_balances (
  period_id  uuid not null references billing_periods(id),
  member_id  uuid not null references members(id),
  amount     numeric(12,2) not null default 0,  -- + member has credit, − member owes
  rice_pots  numeric(8,2)  not null default 0,
  note       text,
  primary key (period_id, member_id)
);

-- -----------------------------------------------------------------------------
-- 5. Meals, guest meals, rice
-- -----------------------------------------------------------------------------
create table meal_entries (
  member_id  uuid not null references members(id),
  meal_date  date not null,
  period_id  uuid not null references billing_periods(id),
  lunch      numeric(2,1) not null default 0 check (lunch in (0, 0.5, 1)),   -- দুপুর
  night      numeric(2,1) not null default 0 check (night in (0, 0.5, 1)),   -- রাত + সকাল
  updated_by uuid references members(id),
  updated_at timestamptz not null default now(),
  primary key (member_id, meal_date)
);
create index on meal_entries (period_id);

create table guest_meals (
  id             uuid primary key default gen_random_uuid(),
  period_id      uuid not null references billing_periods(id),
  host_member_id uuid not null references members(id),
  meal_date      date not null,
  slot           text not null check (slot in ('lunch', 'night')),
  count          numeric(4,1) not null check (count > 0),
  guest_name     text,
  created_by     uuid references members(id),
  created_at     timestamptz not null default now()
);
create index on guest_meals (period_id);

create table rice_entries (
  member_id  uuid not null references members(id),
  entry_date date not null,
  period_id  uuid not null references billing_periods(id),
  count      numeric(3,1) not null check (count between 0 and 3),
  updated_by uuid references members(id),
  updated_at timestamptz not null default now(),
  primary key (member_id, entry_date)
);
create index on rice_entries (period_id);

-- -----------------------------------------------------------------------------
-- 6. Market (বাজার)
-- -----------------------------------------------------------------------------
create table grocery_items (
  id          serial primary key,
  name_bn     text not null unique,
  name_en     text,
  unit        text,                 -- kg, pcs, liter, pot …
  est_price   numeric(10,2),
  sort_order  int not null default 0,
  is_active   boolean not null default true
);

create table market_days (
  id             uuid primary key default gen_random_uuid(),
  period_id      uuid not null references billing_periods(id),
  market_date    date not null,
  status         market_status not null default 'planned',
  is_feast       boolean not null default false,
  lunch_meals    numeric(5,1),        -- মোট মিল দুপুর (বেটি সহ)
  night_meals    numeric(5,1),        -- মোট মিল রাত (বেটি সহ)
  advance_amount numeric(10,2) check (advance_amount >= 0),
  actual_amount  numeric(10,2) check (actual_amount >= 0),
  return_amount  numeric(10,2) generated always as (advance_amount - actual_amount) stored,
  paid_by        uuid references members(id),   -- manager whose cash funded it
  receipt_paths  text[] not null default '{}',
  note           text,
  completed_at   timestamptz,
  approved_by    uuid references members(id),
  approved_at    timestamptz,
  created_by     uuid references members(id),
  created_at     timestamptz not null default now(),
  check (status not in ('done', 'approved') or actual_amount is not null)
);
create index on market_days (period_id, market_date);

create table market_shoppers (
  id             uuid primary key default gen_random_uuid(),
  market_day_id  uuid not null references market_days(id) on delete cascade,
  member_id      uuid not null references members(id),
  status         duty_status not null default 'assigned',
  replaced_by_id uuid references market_shoppers(id),   -- reassignment history (IDEA §14, PRD 6.6)
  note           text,
  created_at     timestamptz not null default now()
);
create unique index market_shopper_active_uq on market_shoppers (market_day_id, member_id)
  where status not in ('reassigned', 'cancelled');

create table market_items (
  id             uuid primary key default gen_random_uuid(),
  market_day_id  uuid not null references market_days(id) on delete cascade,
  grocery_item_id int references grocery_items(id),
  custom_name    text,
  planned_qty    numeric(10,2),
  qty            numeric(10,2),
  unit           text,
  amount         numeric(10,2) check (amount >= 0),
  check (grocery_item_id is not null or custom_name is not null)
);

-- -----------------------------------------------------------------------------
-- 7. Money: deposits, shared expenses, fines, charges, adjustments
--    No hard deletes: rows are voided with a reason.
-- -----------------------------------------------------------------------------
create table deposits (
  id           uuid primary key default gen_random_uuid(),
  period_id    uuid not null references billing_periods(id),
  member_id    uuid not null references members(id),
  deposited_on date not null default current_date,
  amount       numeric(12,2) not null default 0 check (amount >= 0),
  rice_pots    numeric(8,2)  not null default 0 check (rice_pots >= 0),
  method       pay_method not null default 'cash',
  txn_ref      text,                               -- bKash/Nagad transaction id
  proof_path   text,
  received_by  uuid references members(id),       -- PRD A1: meal or online manager
  note         text,
  created_by   uuid references members(id),
  created_at   timestamptz not null default now(),
  voided_at    timestamptz,
  voided_by    uuid references members(id),
  void_reason  text,
  check (amount > 0 or rice_pots > 0),
  check (voided_at is null or void_reason is not null)
);
create index on deposits (period_id, member_id);

create table expense_categories (
  id        serial primary key,
  code      text not null unique,
  name_bn   text not null,
  name_en   text not null,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table shared_expenses (
  id           uuid primary key default gen_random_uuid(),
  period_id    uuid not null references billing_periods(id),
  category_id  int not null references expense_categories(id),
  description  text,
  expense_date date not null default current_date,
  due_date     date,
  amount       numeric(12,2) not null check (amount > 0),
  status       bill_status not null default 'unpaid',
  paid_on      date,
  paid_by      uuid references members(id),
  bill_image_path text,
  created_by   uuid references members(id),
  created_at   timestamptz not null default now(),
  voided_at    timestamptz,
  voided_by    uuid references members(id),
  void_reason  text,
  check (status = 'unpaid' or paid_on is not null),
  check (voided_at is null or void_reason is not null)
);
create index on shared_expenses (period_id);

create table fines (
  id          uuid primary key default gen_random_uuid(),
  period_id   uuid not null references billing_periods(id),
  member_id   uuid not null references members(id),
  fine_date   date not null default current_date,
  reason      text not null,
  amount      numeric(10,2) not null check (amount > 0),
  imposed_by  uuid references members(id),
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   uuid references members(id),
  void_reason text,
  check (voided_at is null or void_reason is not null)
);
create index on fines (period_id, member_id);

-- Individual charges: room rent, development fee, guest-bill share (PRD A5), other
create table member_charges (
  id          uuid primary key default gen_random_uuid(),
  period_id   uuid not null references billing_periods(id),
  member_id   uuid not null references members(id),
  kind        charge_kind not null,
  description text,
  amount      numeric(10,2) not null check (amount > 0),
  created_by  uuid references members(id),
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   uuid references members(id),
  void_reason text,
  check (voided_at is null or void_reason is not null)
);
create index on member_charges (period_id, member_id);

-- Corrections (IDEA §19.4): + credits the member, − debits the member
create table balance_adjustments (
  id          uuid primary key default gen_random_uuid(),
  period_id   uuid not null references billing_periods(id),
  member_id   uuid not null references members(id),
  amount      numeric(12,2) not null check (amount <> 0),
  rice_pots   numeric(8,2) not null default 0,
  reason      text not null,
  created_by  uuid references members(id),
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   uuid references members(id),
  void_reason text
);
create index on balance_adjustments (period_id, member_id);

-- -----------------------------------------------------------------------------
-- 8. Snapshots, statements, invoices (versioned, never edited)
-- -----------------------------------------------------------------------------
create table period_snapshots (
  id               uuid primary key default gen_random_uuid(),
  period_id        uuid not null references billing_periods(id),
  version          int not null,
  is_current       boolean not null default true,
  total_market     numeric(12,2) not null,
  total_meals      numeric(8,1)  not null,
  meal_rate        numeric(10,2) not null,
  total_extra      numeric(12,2) not null,
  member_count     int not null,
  extra_per_member numeric(10,2) not null,
  rice_per_count   numeric(10,4) not null,
  rules            jsonb not null,           -- copy of settings used (min meals, surcharge …)
  reason           text,
  generated_by     uuid references members(id),
  generated_at     timestamptz not null default now(),
  unique (period_id, version)
);
create unique index period_snapshot_current_uq on period_snapshots (period_id) where is_current;

create table member_statements (
  id               uuid primary key default gen_random_uuid(),
  snapshot_id      uuid not null references period_snapshots(id),
  period_id        uuid not null references billing_periods(id),
  member_id        uuid not null references members(id),
  version          int not null,
  is_current       boolean not null default true,
  opening_balance  numeric(12,2) not null,
  deposits         numeric(12,2) not null,
  own_meals        numeric(8,1)  not null,
  billable_meals   numeric(8,1)  not null,
  guest_meals      numeric(8,1)  not null,
  meal_rate        numeric(10,2) not null,
  meal_cost        numeric(12,2) not null,
  guest_cost       numeric(12,2) not null,
  extra_share      numeric(12,2) not null,
  fines            numeric(12,2) not null,
  room_rent        numeric(12,2) not null,
  other_charges    numeric(12,2) not null,
  adjustments      numeric(12,2) not null,
  total_cost       numeric(12,2) not null,
  closing_balance  numeric(12,2) not null,
  rice_opening     numeric(8,2)  not null,
  rice_deposit     numeric(8,2)  not null,
  rice_used        numeric(8,2)  not null,
  rice_closing     numeric(8,2)  not null,
  unique (period_id, member_id, version)
);
create unique index member_statement_current_uq on member_statements (period_id, member_id) where is_current;

create table invoices (
  id              uuid primary key default gen_random_uuid(),
  invoice_no      text not null unique,          -- AC-2026-11-0007-v1
  statement_id    uuid not null unique references member_statements(id),
  period_id       uuid not null references billing_periods(id),
  member_id       uuid not null references members(id),
  version         int not null,
  supersedes_id   uuid references invoices(id),
  revision_reason text,
  pdf_path        text,
  generated_by    uuid references members(id),
  generated_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. Manager cash handover & development fund (Phase 2)
-- -----------------------------------------------------------------------------
create table cash_handovers (
  id              uuid primary key default gen_random_uuid(),
  from_member_id  uuid not null references members(id),
  to_member_id    uuid not null references members(id),
  handover_date   date not null default current_date,
  system_balance  numeric(12,2) not null,   -- what the cashbook said
  handed_amount   numeric(12,2) not null,   -- what was actually handed over
  difference      numeric(12,2) generated always as (handed_amount - system_balance) stored,
  verified_by     uuid references members(id),
  verified_at     timestamptz,
  note            text,
  created_at      timestamptz not null default now(),
  check (from_member_id <> to_member_id)
);

create table dev_fund_txns (
  id           uuid primary key default gen_random_uuid(),
  txn_date     date not null default current_date,
  kind         fund_txn_kind not null,
  member_id    uuid references members(id),     -- payer for fee/contribution
  amount       numeric(12,2) not null check (amount > 0),
  description  text,
  receipt_path text,
  recorded_by  uuid references members(id),
  approved_by  uuid references members(id),
  created_at   timestamptz not null default now(),
  voided_at    timestamptz,
  void_reason  text
);

-- -----------------------------------------------------------------------------
-- 10. Duties: toilet cleaning
-- -----------------------------------------------------------------------------
create table toilets (
  id        smallserial primary key,
  code      text not null unique,     -- 'T-1'
  name_bn   text not null,
  is_active boolean not null default true
);

create table cleaning_duties (
  id             uuid primary key default gen_random_uuid(),
  duty_date      date not null,
  toilet_id      smallint not null references toilets(id),
  member_id      uuid not null references members(id),
  status         duty_status not null default 'assigned',
  completed_at   timestamptz,
  completed_by   uuid references members(id),
  replaced_by_id uuid references cleaning_duties(id),
  note           text,
  created_by     uuid references members(id),
  created_at     timestamptz not null default now()
);
create unique index cleaning_duty_slot_uq on cleaning_duties (duty_date, toilet_id)
  where status not in ('reassigned', 'cancelled');
create index on cleaning_duties (member_id, duty_date);

-- -----------------------------------------------------------------------------
-- 11. Feast (Phase 2)
-- -----------------------------------------------------------------------------
create table feasts (
  id            uuid primary key default gen_random_uuid(),
  period_id     uuid references billing_periods(id),
  title         text not null,
  feast_date    date not null,
  menu          text,
  budget        numeric(12,2),
  market_day_id uuid references market_days(id),   -- its shopping, if any
  cost_policy   text not null default 'meal_pool'
                check (cost_policy in ('meal_pool', 'equal_share', 'participants')),  -- PRD A8
  album_id      uuid,
  created_at    timestamptz not null default now()
);

create table feast_participants (
  feast_id     uuid not null references feasts(id) on delete cascade,
  member_id    uuid not null references members(id),
  guest_count  smallint not null default 0,
  contribution numeric(10,2) not null default 0,
  primary key (feast_id, member_id)
);

-- -----------------------------------------------------------------------------
-- 12. Public content & engagement
-- -----------------------------------------------------------------------------
create table site_pages (
  slug       text primary key,          -- 'about', 'rules', 'facilities'
  title_bn   text not null,
  title_en   text,
  content_md text not null default '',
  updated_by uuid references members(id),
  updated_at timestamptz not null default now()
);

create table notices (
  id             uuid primary key default gen_random_uuid(),
  title_bn       text not null,
  title_en       text,
  body           text,
  priority       notice_priority not null default 'normal',
  show_in_ticker boolean not null default true,
  is_public      boolean not null default true,
  starts_at      timestamptz not null default now(),
  expires_at     timestamptz,
  published_by   uuid references members(id),
  created_at     timestamptz not null default now()
);

create table events (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('birthday', 'feast', 'event', 'tour', 'other')),
  title       text not null,
  event_date  date not null,
  description text,
  is_public   boolean not null default true,
  created_by  uuid references members(id)
);

create table gallery_albums (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  category    text not null check (category in ('birthday', 'event', 'feast', 'special_food', 'tour', 'trip', 'celebration', 'other')),
  event_date  date,
  description text,
  cover_path  text,
  is_public   boolean not null default true,
  created_by  uuid references members(id),
  created_at  timestamptz not null default now()
);
alter table feasts add foreign key (album_id) references gallery_albums(id);

create table gallery_media (
  id          uuid primary key default gen_random_uuid(),
  album_id    uuid not null references gallery_albums(id) on delete cascade,
  kind        media_kind not null default 'image',
  path        text not null,
  caption     text,
  sort_order  int not null default 0,
  uploaded_by uuid references members(id),
  created_at  timestamptz not null default now()
);

create table contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text,
  email      text,
  message    text not null,
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);

create table membership_applications (
  id              uuid primary key default gen_random_uuid(),
  full_name       text not null,
  home_address    text,
  phone           text not null,
  whatsapp        text,
  email           text,
  intended_join   date,
  message         text,
  status          application_status not null default 'new',
  reviewed_by     uuid references members(id),
  reviewed_at     timestamptz,
  admin_note      text,
  created_at      timestamptz not null default now()
);

create table notifications (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references members(id),
  kind          text not null,       -- market_duty, cleaning_duty, bill_due, invoice_ready, notice …
  title         text not null,
  body          text,
  link          text,
  read_at       timestamptz,
  emailed_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index on notifications (member_id, read_at);

-- -----------------------------------------------------------------------------
-- 13. Audit log (append-only)
-- -----------------------------------------------------------------------------
create table audit_log (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_user  uuid,
  actor_member uuid,
  table_name  text not null,
  row_id      text,
  action      text not null,          -- INSERT, UPDATE, DELETE, CLOSE, REOPEN, HANDOVER
  old_data    jsonb,
  new_data    jsonb,
  reason      text
);
create index on audit_log (table_name, row_id);
create index on audit_log (occurred_at desc);

-- =============================================================================
-- 14. Helper functions (used by RLS)
-- =============================================================================
create or replace function current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from members where user_id = auth.uid()
$$;

create or replace function has_role(p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from role_assignments ra
    where ra.member_id = current_member_id()
      and ra.role = p_role
      and ra.starts_on <= current_date
      and (ra.ends_on is null or ra.ends_on >= current_date)
  )
$$;

create or replace function is_admin() returns boolean
language sql stable as $$ select has_role('admin') $$;

-- Managers may edit only open months inside the edit window (PRD 6.3); admins always.
create or replace function can_edit_period(p_period uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1
    from billing_periods bp cross join mess_settings s
    where bp.id = p_period
      and bp.status = 'open'
      and bp.starts_on >= (date_trunc('month', current_date)
                           - make_interval(months => s.manager_edit_window_months))::date
      and (bp.meal_manager_id = current_member_id()
           or has_role('monitor') or has_role('online_manager'))
  )
$$;

create or replace function is_meal_manager_now() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from billing_periods
    where meal_manager_id = current_member_id()
      and current_date between starts_on and ends_on
  )
$$;

create or replace function is_staff() returns boolean   -- any management role right now
language sql stable as $$
  select is_admin() or has_role('monitor') or has_role('online_manager')
      or has_role('dev_manager') or is_meal_manager_now()
$$;

create or replace function my_roles() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct r), '{}') from (
    select ra.role as r from role_assignments ra
    where ra.member_id = current_member_id()
      and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)
    union all
    select 'meal_manager' where is_meal_manager_now()
    union all
    select 'member' where current_member_id() is not null
  ) x
$$;

-- First login: link auth user to the member profile with the same email (PRD 6.1)
create or replace function link_member_by_email() returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from members where user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  update members set user_id = auth.uid()
  where user_id is null
    and lower(email) = lower((select email from auth.users where id = auth.uid()))
  returning id into v_id;
  return v_id;
end $$;

-- =============================================================================
-- 15. Calculation engine — the single source of truth (PRD §5)
-- =============================================================================
create or replace function compute_period(p_period uuid)
returns table (
  member_id uuid, full_name text,
  opening_balance numeric, deposits numeric,
  own_meals numeric, billable_meals numeric, guest_meals numeric,
  meal_rate numeric, meal_cost numeric, guest_cost numeric,
  extra_share numeric, fines numeric, room_rent numeric, other_charges numeric,
  adjustments numeric, total_cost numeric, closing_balance numeric,
  rice_opening numeric, rice_deposit numeric, rice_used numeric, rice_closing numeric,
  total_market numeric, total_meals numeric, total_extra numeric,
  member_count int, extra_per_member numeric, rice_per_count numeric
)
language sql stable security definer set search_path = public as $$
with p as (
  select * from billing_periods where id = p_period
),
s as (select * from mess_settings where id = 1),
prev as (
  select bp.id from billing_periods bp, p
  where bp.starts_on < p.starts_on
  order by bp.starts_on desc limit 1
),
roster as (            -- boarders present at any time in the month (PRD A4)
  select m.id, m.full_name,
         (m.joined_on <= p.starts_on and (m.left_on is null or m.left_on >= p.ends_on)) as full_month
  from members m, p
  where m.member_type = 'boarder'
    and m.joined_on <= p.ends_on
    and (m.left_on is null or m.left_on >= p.starts_on)
),
meal  as (select me.member_id, sum(me.lunch + me.night) v from meal_entries me where me.period_id = p_period group by 1),
guest as (select g.host_member_id member_id, sum(g.count) v from guest_meals g where g.period_id = p_period group by 1),
rice  as (select r.member_id, sum(r.count) v from rice_entries r where r.period_id = p_period group by 1),
dep   as (select d.member_id, sum(d.amount) amt, sum(d.rice_pots) pots
          from deposits d where d.period_id = p_period and d.voided_at is null group by 1),
fin   as (select f.member_id, sum(f.amount) v from fines f where f.period_id = p_period and f.voided_at is null group by 1),
chg   as (select c.member_id,
                 coalesce(sum(c.amount) filter (where c.kind = 'room_rent'), 0) rent,
                 coalesce(sum(c.amount) filter (where c.kind <> 'room_rent'), 0) other
          from member_charges c where c.period_id = p_period and c.voided_at is null group by 1),
adj   as (select a.member_id, sum(a.amount) amt, sum(a.rice_pots) pots
          from balance_adjustments a where a.period_id = p_period and a.voided_at is null group by 1),
opening as (
  select r.id member_id,
         coalesce(ob.amount, st.closing_balance, 0) bal,
         coalesce(ob.rice_pots, st.rice_closing, 0) rice
  from roster r
  left join opening_balances ob on ob.period_id = p_period and ob.member_id = r.id
  left join member_statements st on st.member_id = r.id and st.is_current
                                and st.period_id = (select id from prev)
),
base as (
  select r.id, r.full_name,
         coalesce(meal.v, 0) own,
         case when r.full_month then greatest(coalesce(meal.v, 0), s.min_billable_meals)
              else coalesce(meal.v, 0) end billable,
         coalesce(guest.v, 0) guest,
         coalesce(rice.v, 0) rice_count
  from roster r cross join s
  left join meal  on meal.member_id  = r.id
  left join guest on guest.member_id = r.id
  left join rice  on rice.member_id  = r.id
),
tot as (
  select
    (select coalesce(sum(md.actual_amount), 0) from market_days md
      where md.period_id = p_period and md.status in ('done', 'approved')) market,
    sum(b.billable) + sum(b.guest) meals,
    sum(b.rice_count) rice_count,
    (select coalesce(sum(se.amount), 0) from shared_expenses se
      where se.period_id = p_period and se.voided_at is null) extra,
    count(*)::int members
  from base b
),
rates as (
  select t.*,
         case when t.meals > 0 then round(t.market / t.meals, 2) else 0 end rate,
         case when t.members > 0 then round(t.extra / t.members, 0) else 0 end extra_each,
         case when p.rice_used_pots > 0 and t.rice_count > 0
              then p.rice_used_pots / t.rice_count else 1 end rice_rate
  from tot t cross join p
),
calc as (
  select b.id, b.full_name, b.own, b.billable, b.guest,
         o.bal, o.rice,
         coalesce(dep.amt, 0) dep_amt, coalesce(dep.pots, 0) dep_pots,
         round(b.billable * x.rate, 0) meal_cost,
         round(b.guest * (x.rate + s.guest_meal_surcharge), 0) guest_cost,
         x.extra_each extra_share,
         coalesce(fin.v, 0) fine,
         coalesce(chg.rent, 0) rent,
         coalesce(chg.other, 0) other,
         coalesce(adj.amt, 0) adj_amt, coalesce(adj.pots, 0) adj_pots,
         round(b.rice_count * x.rice_rate, 2) rice_used,
         x.*
  from base b cross join rates x cross join s
  join opening o on o.member_id = b.id
  left join dep on dep.member_id = b.id
  left join fin on fin.member_id = b.id
  left join chg on chg.member_id = b.id
  left join adj on adj.member_id = b.id
)
select c.id, c.full_name,
       c.bal, c.dep_amt,
       c.own, c.billable, c.guest,
       c.rate, c.meal_cost, c.guest_cost,
       c.extra_share, c.fine, c.rent, c.other,
       c.adj_amt,
       c.meal_cost + c.guest_cost + c.extra_share + c.fine + c.rent + c.other,
       c.bal + c.dep_amt + c.adj_amt
         - (c.meal_cost + c.guest_cost + c.extra_share + c.fine + c.rent + c.other),
       c.rice, c.dep_pots, c.rice_used, c.rice + c.dep_pots + c.adj_pots - c.rice_used,
       c.market, c.meals, c.extra, c.members, c.extra_each, c.rice_rate
from calc c
order by c.full_name
$$;

-- Warnings shown before closing (PRD 6.3) — advisory, does not block
create or replace function period_close_checklist(p_period uuid)
returns table (code text, message_bn text, count bigint)
language sql stable security definer set search_path = public as $$
  with p as (select * from billing_periods where id = p_period)
  select 'market_pending', 'সম্পন্ন/অনুমোদন হয়নি এমন বাজার',
         (select count(*) from market_days where period_id = p_period and status = 'planned')
  union all
  select 'days_without_meals', 'যেসব দিনে কোনো মিল এন্ট্রি নেই',
         (select count(*) from p, generate_series(p.starts_on, least(p.ends_on, current_date), '1 day') d
          where not exists (select 1 from meal_entries me where me.period_id = p_period and me.meal_date = d::date))
  union all
  select 'unpaid_bills', 'অপরিশোধিত বিল',
         (select count(*) from shared_expenses where period_id = p_period and status = 'unpaid' and voided_at is null)
$$;

-- =============================================================================
-- 16. Close / reopen (versioned snapshots)
-- =============================================================================
create or replace function close_period(p_period uuid, p_reason text default null)
returns int     -- new version number
language plpgsql security definer set search_path = public as $$
declare
  v_period  billing_periods;
  v_version int;
  v_snap    uuid;
  v_me      uuid := current_member_id();
  r         record;
  v_stmt    uuid;
  v_prev_inv uuid;
  v_seq     int := 0;
begin
  select * into v_period from billing_periods where id = p_period for update;
  if v_period.id is null then raise exception 'period not found'; end if;
  if v_period.status = 'closed' then raise exception 'period already closed'; end if;
  if not (is_admin() or (v_period.status = 'open' and v_period.meal_manager_id = v_me)) then
    raise exception 'not allowed to close this period';
  end if;
  if v_period.status = 'reopened' and p_reason is null then
    raise exception 'a reason is required when closing a revised period';
  end if;

  select coalesce(max(version), 0) + 1 into v_version from period_snapshots where period_id = p_period;
  update period_snapshots   set is_current = false where period_id = p_period and is_current;
  update member_statements  set is_current = false where period_id = p_period and is_current;

  insert into period_snapshots (period_id, version, total_market, total_meals, meal_rate, total_extra,
                                member_count, extra_per_member, rice_per_count, rules, reason, generated_by)
  select p_period, v_version, c.total_market, c.total_meals, c.meal_rate, c.total_extra,
         c.member_count, c.extra_per_member, c.rice_per_count,
         (select to_jsonb(s) - 'id' from mess_settings s where s.id = 1), p_reason, v_me
  from compute_period(p_period) c limit 1
  returning id into v_snap;

  if v_snap is null then raise exception 'no members in this period'; end if;

  for r in select * from compute_period(p_period) loop
    v_seq := v_seq + 1;
    insert into member_statements (snapshot_id, period_id, member_id, version,
      opening_balance, deposits, own_meals, billable_meals, guest_meals, meal_rate, meal_cost,
      guest_cost, extra_share, fines, room_rent, other_charges, adjustments, total_cost,
      closing_balance, rice_opening, rice_deposit, rice_used, rice_closing)
    values (v_snap, p_period, r.member_id, v_version,
      r.opening_balance, r.deposits, r.own_meals, r.billable_meals, r.guest_meals, r.meal_rate, r.meal_cost,
      r.guest_cost, r.extra_share, r.fines, r.room_rent, r.other_charges, r.adjustments, r.total_cost,
      r.closing_balance, r.rice_opening, r.rice_deposit, r.rice_used, r.rice_closing)
    returning id into v_stmt;

    select i.id into v_prev_inv from invoices i
    where i.period_id = p_period and i.member_id = r.member_id and i.version = v_version - 1;

    insert into invoices (invoice_no, statement_id, period_id, member_id, version,
                          supersedes_id, revision_reason, generated_by)
    values (format('AC-%s-%s-%s-v%s', v_period.year, lpad(v_period.month::text, 2, '0'),
                   lpad(v_seq::text, 4, '0'), v_version),
            v_stmt, p_period, r.member_id, v_version, v_prev_inv,
            case when v_version > 1 then p_reason end, v_me);
  end loop;

  update billing_periods
     set status = 'closed', closed_at = now(), closed_by = v_me, needs_reclose = false
   where id = p_period;

  -- a later month that is already closed now has a stale opening balance (PRD A13)
  update billing_periods set needs_reclose = true
   where starts_on > v_period.starts_on and status = 'closed' and v_version > 1;

  insert into audit_log (actor_user, actor_member, table_name, row_id, action, new_data, reason)
  values (auth.uid(), v_me, 'billing_periods', p_period::text, 'CLOSE',
          jsonb_build_object('version', v_version), p_reason);
  return v_version;
end $$;

create or replace function reopen_period(p_period uuid, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'only admin can reopen'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason required'; end if;
  update billing_periods set status = 'reopened' where id = p_period and status = 'closed';
  if not found then raise exception 'period is not closed'; end if;
  insert into audit_log (actor_user, actor_member, table_name, row_id, action, reason)
  values (auth.uid(), current_member_id(), 'billing_periods', p_period::text, 'REOPEN', p_reason);
end $$;

-- Member self-service RPCs: only the allowed columns change
create or replace function update_my_profile(
  p_phone text, p_whatsapp text, p_email text, p_education text, p_institution text,
  p_bio text, p_socials jsonb, p_photo_path text, p_show_contact_public boolean
) returns void
language plpgsql security definer set search_path = public as $$
begin
  update members set phone = p_phone, whatsapp = p_whatsapp, email = p_email,
         education = p_education, institution = p_institution, bio = p_bio,
         socials = coalesce(p_socials, '{}'), photo_path = p_photo_path,
         show_contact_public = coalesce(p_show_contact_public, false), updated_at = now()
   where id = current_member_id();
  if not found then raise exception 'no linked member profile'; end if;
end $$;

-- The assigned shopper records the actual cost and marks the market done (PRD 6.6)
create or replace function complete_market_day(p_day uuid, p_actual numeric, p_receipts text[] default '{}')
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from market_shoppers
                 where market_day_id = p_day and member_id = current_member_id()
                   and status = 'assigned')
     and not can_edit_period((select period_id from market_days where id = p_day)) then
    raise exception 'not allowed';
  end if;
  update market_days
     set actual_amount = p_actual, status = 'done', completed_at = now(),
         receipt_paths = receipt_paths || coalesce(p_receipts, '{}')
   where id = p_day and status = 'planned'
     and (select status from billing_periods where id = period_id) <> 'closed';
  if not found then raise exception 'market day is not open for completion'; end if;
  update market_shoppers set status = 'done'
   where market_day_id = p_day and status = 'assigned';
end $$;

create or replace function mark_cleaning_done(p_duty uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update cleaning_duties
     set status = 'done', completed_at = now(), completed_by = current_member_id()
   where id = p_duty
     and status in ('assigned', 'missed')
     and (member_id = current_member_id() or is_staff());
  if not found then raise exception 'not allowed'; end if;
end $$;

-- =============================================================================
-- 17. Audit trigger (all money & register tables)
-- =============================================================================
create or replace function audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (actor_user, actor_member, table_name, row_id, action, old_data, new_data)
  values (auth.uid(), current_member_id(), tg_table_name,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id',
                   concat_ws('/', to_jsonb(coalesce(new, old)) ->> 'member_id',
                                  to_jsonb(coalesce(new, old)) ->> 'meal_date',
                                  to_jsonb(coalesce(new, old)) ->> 'entry_date')),
          tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'members', 'member_private', 'role_assignments', 'room_rent_rates', 'room_assignments',
    'billing_periods', 'opening_balances', 'meal_entries', 'guest_meals', 'rice_entries',
    'market_days', 'market_shoppers', 'market_items', 'deposits', 'shared_expenses', 'fines',
    'member_charges', 'balance_adjustments', 'cash_handovers', 'dev_fund_txns',
    'cleaning_duties', 'mess_settings'
  ] loop
    execute format('create trigger audit_%1$s after insert or update or delete on %1$I
                    for each row execute function audit_trigger()', t);
  end loop;
end $$;

-- =============================================================================
-- 18. Row Level Security
-- =============================================================================
do $$
declare t text;
begin
  -- enable RLS everywhere
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;

  -- period-bound registers & money: members read all (transparency, PRD §4.1),
  -- managers write within the edit window, never hard-delete money rows
  foreach t in array array[
    'meal_entries', 'guest_meals', 'rice_entries', 'market_days', 'deposits',
    'shared_expenses', 'fines', 'member_charges', 'balance_adjustments', 'opening_balances'
  ] loop
    execute format('create policy %1$s_read on %1$I for select to authenticated
                    using (current_member_id() is not null)', t);
    execute format('create policy %1$s_insert on %1$I for insert to authenticated
                    with check (can_edit_period(period_id))', t);
    execute format('create policy %1$s_update on %1$I for update to authenticated
                    using (can_edit_period(period_id)) with check (can_edit_period(period_id))', t);
  end loop;
  -- registers (not money) may be deleted inside the window
  foreach t in array array['meal_entries', 'guest_meals', 'rice_entries'] loop
    execute format('create policy %1$s_delete on %1$I for delete to authenticated
                    using (can_edit_period(period_id))', t);
  end loop;

  -- read-only for members, written only by admin (or via security-definer functions)
  foreach t in array array[
    'period_snapshots', 'member_statements', 'invoices', 'billing_periods',
    'role_assignments', 'rooms', 'room_rent_rates', 'room_assignments',
    'grocery_items', 'expense_categories', 'toilets', 'cash_handovers', 'dev_fund_txns',
    'feasts', 'feast_participants', 'members'
  ] loop
    execute format('create policy %1$s_read on %1$I for select to authenticated
                    using (current_member_id() is not null)', t);
    execute format('create policy %1$s_admin on %1$I for all to authenticated
                    using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- market children follow their market day
create policy market_shoppers_read  on market_shoppers for select to authenticated using (current_member_id() is not null);
create policy market_shoppers_write on market_shoppers for all to authenticated
  using (can_edit_period((select period_id from market_days where id = market_day_id)))
  with check (can_edit_period((select period_id from market_days where id = market_day_id)));
create policy market_items_read  on market_items for select to authenticated using (current_member_id() is not null);
create policy market_items_write on market_items for all to authenticated
  using (can_edit_period((select period_id from market_days where id = market_day_id))
         or exists (select 1 from market_shoppers ms where ms.market_day_id = market_items.market_day_id
                    and ms.member_id = current_member_id() and ms.status = 'assigned'))
  with check (can_edit_period((select period_id from market_days where id = market_day_id))
         or exists (select 1 from market_shoppers ms where ms.market_day_id = market_items.market_day_id
                    and ms.member_id = current_member_id() and ms.status = 'assigned'));

-- members: monitor can manage; a member edits own profile through the app (allowed columns via RPC/API)
create policy members_monitor on members for all to authenticated
  using (has_role('monitor')) with check (has_role('monitor'));
create policy member_private_admin on member_private for all to authenticated
  using (is_admin()) with check (is_admin());

-- managers: open months & handovers
create policy billing_periods_meal_mgr on billing_periods for update to authenticated
  using (meal_manager_id = current_member_id() and status = 'open')
  with check (meal_manager_id = current_member_id() and status = 'open');
create policy cash_handovers_online on cash_handovers for insert to authenticated
  with check (from_member_id = current_member_id() and has_role('online_manager'));
create policy dev_fund_mgr on dev_fund_txns for all to authenticated
  using (has_role('dev_manager')) with check (has_role('dev_manager'));

-- duties
create policy cleaning_read  on cleaning_duties for select to authenticated using (current_member_id() is not null);
create policy cleaning_staff on cleaning_duties for all to authenticated using (is_staff()) with check (is_staff());

-- settings
create policy settings_read  on mess_settings for select using (true);
create policy settings_admin on mess_settings for update to authenticated using (is_admin()) with check (is_admin());

-- public content (anon can read published rows)
create policy site_pages_read   on site_pages for select using (true);
create policy site_pages_write  on site_pages for all to authenticated using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create policy notices_read      on notices for select using (is_public or current_member_id() is not null);
create policy notices_write     on notices for all to authenticated using (is_staff()) with check (is_staff());
create policy events_read       on events for select using (is_public or current_member_id() is not null);
create policy events_write      on events for all to authenticated using (is_staff()) with check (is_staff());
create policy albums_read       on gallery_albums for select using (is_public or current_member_id() is not null);
create policy albums_write      on gallery_albums for all to authenticated using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create policy media_read        on gallery_media for select using (exists (select 1 from gallery_albums a where a.id = album_id and (a.is_public or current_member_id() is not null)));
create policy media_write       on gallery_media for all to authenticated using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create policy contact_insert    on contact_messages for insert with check (true);
create policy contact_staff     on contact_messages for all to authenticated using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create policy apply_insert      on membership_applications for insert with check (status = 'new');
create policy apply_staff       on membership_applications for all to authenticated using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create policy notif_own         on notifications for select to authenticated using (member_id = current_member_id());
create policy notif_mark_read   on notifications for update to authenticated using (member_id = current_member_id()) with check (member_id = current_member_id());
create policy audit_read        on audit_log for select to authenticated using (is_admin() or has_role('monitor'));
-- audit_log: no insert/update/delete policy → only security-definer triggers write to it

-- =============================================================================
-- 19. Public views (anon) — expose only safe columns
-- =============================================================================
create view public_member_cards as
select m.id, m.full_name, m.full_name_bn, m.member_type, m.status, m.photo_path,
       m.education, m.institution, m.bio, m.socials, m.display_order, m.joined_on, m.left_on,
       case when m.show_contact_public then m.phone end    as phone,
       case when m.show_contact_public then m.whatsapp end as whatsapp,
       case when m.show_contact_public then m.email end    as email,
       (select array_agg(ra.role order by ra.role) from role_assignments ra
         where ra.member_id = m.id and ra.role <> 'admin'
           and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)) as current_roles,
       exists (select 1 from billing_periods bp where bp.meal_manager_id = m.id
               and current_date between bp.starts_on and bp.ends_on) as is_current_meal_manager
from members m;

create view public_manager_history as           -- current on top, previous below (IDEA §5.4)
select ra.role, ra.member_id, m.full_name, m.photo_path, ra.starts_on, ra.ends_on,
       (ra.ends_on is null or ra.ends_on >= current_date) as is_current
from role_assignments ra join members m on m.id = ra.member_id
where ra.role <> 'admin'
union all
select 'meal_manager', bp.meal_manager_id, m.full_name, m.photo_path, bp.starts_on, bp.ends_on,
       current_date between bp.starts_on and bp.ends_on
from billing_periods bp join members m on m.id = bp.meal_manager_id;

create view public_cleaning_schedule as
select cd.duty_date, t.code as toilet, m.full_name, cd.status
from cleaning_duties cd
join toilets t on t.id = cd.toilet_id
join members m on m.id = cd.member_id
where cd.status not in ('reassigned', 'cancelled')
  and cd.duty_date >= current_date - 7;

-- compute_period exposes every member's balance, so anon must not call it directly
create or replace function public_current_meal_rate() returns numeric
language sql stable security definer set search_path = public as $$
  select c.meal_rate
  from billing_periods bp, compute_period(bp.id) c
  where current_date between bp.starts_on and bp.ends_on
  limit 1
$$;

revoke execute on function compute_period(uuid), period_close_checklist(uuid),
  close_period(uuid, text), reopen_period(uuid, text) from public, anon;
grant execute on function compute_period(uuid), period_close_checklist(uuid),
  close_period(uuid, text), reopen_period(uuid, text) to authenticated;

create view public_home_stats as
with cur as (select id, rice_used_pots from billing_periods
             where current_date between starts_on and ends_on)
select
  (select count(*) from members where status = 'active' and member_type = 'boarder') as active_members,
  (select count(*) from rooms where is_active) as total_rooms,
  (select coalesce(sum(lunch + night), 0) from meal_entries where period_id = (select id from cur)) as month_meals,
  (select coalesce(sum(lunch), 0) from meal_entries where meal_date = current_date) as today_lunch,
  (select coalesce(sum(night), 0) from meal_entries where meal_date = current_date) as today_night,
  (select coalesce(sum(actual_amount), 0) from market_days
    where period_id = (select id from cur) and status in ('done', 'approved')) as month_market,
  public_current_meal_rate() as current_meal_rate;

create view public_today_market as
select md.market_date, md.status, md.actual_amount,
       array_agg(m.full_name) filter (where ms.status = 'assigned' or ms.status = 'done') as shoppers
from market_days md
left join market_shoppers ms on ms.market_day_id = md.id
left join members m on m.id = ms.member_id
where md.market_date between current_date and current_date + 1
group by md.id;

create view public_electricity_bill as
select se.amount, se.due_date, se.status, se.paid_on, se.expense_date
from shared_expenses se join expense_categories ec on ec.id = se.category_id
where ec.code = 'electricity' and se.voided_at is null
order by se.expense_date desc limit 1;

create view public_ticker as
select title_bn, title_en, priority, starts_at from notices
where is_public and show_in_ticker and starts_at <= now() and (expires_at is null or expires_at > now());

grant select on public_member_cards, public_manager_history, public_cleaning_schedule,
                public_home_stats, public_today_market, public_electricity_bill, public_ticker
  to anon, authenticated;

-- =============================================================================
-- 20. Seed data
-- =============================================================================
insert into expense_categories (code, name_bn, name_en, sort_order) values
  ('khala',       'খালা বিল (রাঁধুনি)',       'Cook (khala) salary', 1),
  ('wifi',        'ওয়াইফাই বিল',              'Wi-Fi bill',          2),
  ('electricity', 'বিদ্যুৎ বিল',               'Electricity bill',    3),
  ('gas',         'গ্যাস বিল',                'Gas bill',            4),
  ('firewood',    'খড়ি বিল',                 'Firewood',            5),
  ('cleaning',    'সাবান/পরিষ্কার সামগ্রী',     'Soap & cleaning',     6),
  ('water',       'পানি বিল',                 'Water bill',          7),
  ('repair',      'মেরামত',                  'Repair',              8),
  ('transport',   'পরিবহন/রিক্সা',             'Transport',           9),
  ('rice',        'চাল ক্রয়',                 'Rice purchase',       10),
  ('misc',        'বিবিধ',                   'Miscellaneous',       11);

insert into toilets (code, name_bn) values ('T-1', 'টয়লেট-১'), ('T-2', 'টয়লেট-২'), ('T-3', 'টয়লেট-৩');

-- 42 items of the paper market form (docs/bazar-list.md)
insert into grocery_items (name_bn, sort_order)
select name, ord from unnest(array[
  'মুরগী','হাঁস','গরু/খাসি','মাছ','ডিম','তেল','পেঁয়াজ','মরিচ','হলুদ','মসলা','লবণ','আদা','রসুন',
  'আলু','বেগুন','বাধাকপি','ফুলকপি','কুমড়া','করলা','কায়তা','শিম','বরবটি','টমেটো','ঢেড়স','লাউ',
  'পটল','ঝিঙ্গা','মশুর ডাল','বুটের ডাল','ছোলা বুট','শাক','শসা','গাজর','কাঁচা কলা','লেবু','পেঁপে',
  'শুটকি','পোলার চাল','কিসমিস','বাদাম','অন্যান্য','রিক্সা ভাড়া'
]) with ordinality as x(name, ord);

-- Current members (docs/toilet-cleaning.md), in rotation order.
-- joined_on = first month in the system; replace with real joining dates when known.
insert into members (full_name, display_order, joined_on)
select name, ord, date '2026-11-01' from unnest(array[
  'Fahim','Ariful','Younus','Sagor','Nisan','Nurujjaman','Hasinur','Tonmoy','Sourov',
  'Sabbir','Jahid','Safi','Manik','Mahir','Mujahid','Jomir','Adil','Sohag'
]) with ordinality as x(name, ord);

insert into billing_periods (year, month) values (2026, 11);

-- Toilet schedule 5-Nov-2026 … 10-Dec-2026: members 1-3 on week 1, 4-6 on week 2, …
insert into cleaning_duties (duty_date, toilet_id, member_id)
select date '2026-11-05' + ((m.display_order - 1) / 3) * 7,
       ((m.display_order - 1) % 3) + 1,
       m.id
from members m;
