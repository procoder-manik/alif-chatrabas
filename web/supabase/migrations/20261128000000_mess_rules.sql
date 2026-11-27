-- =============================================================================
-- 0002 — মেসের নিয়মাবলী (docs/mess-rules.md) as data + business rules
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Settings for the poster's numbers (all editable later)
-- -----------------------------------------------------------------------------
alter table mess_settings
  alter column development_fee set default 1000,
  add column min_stay_months           smallint     not null default 3,
  add column fine_missed_market        numeric(8,2) not null default 100,  -- rule 5
  add column fine_missed_meeting       numeric(8,2) not null default 100,  -- rule 8
  add column fine_late_deposit         numeric(8,2) not null default 50,   -- rule 9
  add column fine_missed_cleaning      numeric(8,2) not null default 50,   -- rule 11
  add column deposit_due_day_1         smallint     not null default 10 check (deposit_due_day_1 between 1 and 28),
  add column deposit_due_amount_1      numeric(10,2) not null default 1000,
  add column deposit_due_day_2         smallint     not null default 20 check (deposit_due_day_2 between 1 and 28),
  add column deposit_due_amount_2      numeric(10,2) not null default 2200, -- in addition to amount 1
  add column meeting_days_before_end   smallint     not null default 1;
update mess_settings set development_fee = 1000 where id = 1 and development_fee = 0;

-- -----------------------------------------------------------------------------
-- 2. The rules page (public, editable by admin / monitor)
-- -----------------------------------------------------------------------------
create table mess_rules (
  id          uuid primary key default gen_random_uuid(),
  sort_order  int not null,
  text_bn     text not null check (length(trim(text_bn)) > 0),
  text_en     text,
  is_active   boolean not null default true,
  updated_by  uuid references members(id),
  updated_at  timestamptz not null default now()
);
create index on mess_rules (sort_order);
alter table mess_rules enable row level security;
create policy mess_rules_read  on mess_rules for select using (is_active or is_admin() or has_role('monitor'));
create policy mess_rules_write on mess_rules for all to authenticated
  using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));
create trigger audit_mess_rules after insert or update or delete on mess_rules
  for each row execute function audit_trigger();

insert into mess_rules (sort_order, text_bn) values
  (1,  'উন্নয়ন ফি ১,০০০ (এক হাজার) টাকা, যা অফেরতযোগ্য।'),
  (2,  'মেসে উঠার পর কমপক্ষে ৩ (তিন) মাস থাকিতে হবে।'),
  (3,  'মেসে উঠার পরের মাসে ম্যানেজারি করিতে হবে।'),
  (4,  'ম্যানেজারি করতে না চাইলে অতিরিক্ত একজনকে নিয়োগ করিতে হবে (যদি কেউ টাকার বিনিময়ে ইচ্ছা পোষণ করেন)।'),
  (5,  'বাজার বাধ্যতামূলক করিতে হবে (না করিলে ১০০ টাকা জরিমানা)।'),
  (6,  'মাস শেষের এক দিন আগে মিটিং করিতে হবে।'),
  (7,  'ম্যানেজারকে অবশ্যই মিটিং এ উপস্থিত থাকিতে হবে।'),
  (8,  'ইচ্ছাকৃতভাবে মিটিং এ উপস্থিত না থাকিলে ১০০ টাকা জরিমানা।'),
  (9,  '১০ তারিখের মধ্যে মিলে ১,০০০ টাকা ও ২০ তারিখের মধ্যে ২,২০০ টাকা জমা না করিলে ৫০ টাকা জরিমানা।'),
  (10, 'মিলে টাকা জমা না থাকিলে ম্যানেজার মিল বন্ধ করিতে বাধ্য হবেন।'),
  (11, 'নির্ধারিত তারিখে বাথরুম পরিষ্কার না করিলে ৫০ টাকা জরিমানা।'),
  (12, 'ম্যানেজারকে অবশ্যই চাউলের ভালো মন্দ দেখে নিতে হবে।'),
  (13, 'মেসের ভেতর ধূমপান সম্পূর্ণ ভাবে নিষিদ্ধ।');

grant select on mess_rules to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Rule-based fines: the system proposes, a manager confirms (never silent)
-- -----------------------------------------------------------------------------
alter table fines
  add column rule_code text check (rule_code in ('late_deposit_1', 'late_deposit_2', 'missed_market',
                                                 'missed_cleaning', 'missed_meeting', 'other')),
  add column ref_date  date;
create unique index fines_rule_once_uq on fines (period_id, member_id, rule_code, ref_date)
  where voided_at is null and rule_code is not null and rule_code <> 'other';

-- Proposed fines for a month that are not yet imposed (rules 5, 9, 11)
create or replace function rule_fine_candidates(p_period uuid)
returns table (member_id uuid, full_name text, rule_code text, ref_date date, amount numeric, reason_bn text)
language sql stable security definer set search_path = public as $$
  with p as (select * from billing_periods where id = p_period),
  s as (select * from mess_settings where id = 1),
  roster as (
    select m.id, m.full_name, m.joined_on from members m, p
    where m.member_type = 'boarder' and m.joined_on <= p.ends_on
      and (m.left_on is null or m.left_on >= p.starts_on)
  ),
  deadlines as (
    select 'late_deposit_1'::text code, make_date(p.year, p.month, s.deposit_due_day_1) due,
           s.deposit_due_amount_1 need
    from p, s
    union all
    select 'late_deposit_2', make_date(p.year, p.month, s.deposit_due_day_2),
           s.deposit_due_amount_1 + s.deposit_due_amount_2
    from p, s
  ),
  cand as (
    -- rule 9: not enough deposited by the deadline (members who joined after it are exempt)
    select r.id, r.full_name, d.code, d.due,
           s.fine_late_deposit amt,
           format('%s তারিখের মধ্যে মোট ৳%s জমা হয়নি (জমা ৳%s)', extract(day from d.due),
                  d.need::int, coalesce(sum(dp.amount), 0)::int) reason
    from roster r cross join deadlines d cross join s
    left join deposits dp on dp.member_id = r.id and dp.period_id = p_period
                         and dp.voided_at is null and dp.deposited_on <= d.due
    where d.due < current_date and r.joined_on <= d.due
    group by r.id, r.full_name, d.code, d.due, d.need, s.fine_late_deposit
    having coalesce(sum(dp.amount), 0) < d.need
    union all
    -- rule 11: toilet duty missed
    select r.id, r.full_name, 'missed_cleaning', cd.duty_date, s.fine_missed_cleaning,
           format('%s তারিখে টয়লেট %s পরিষ্কার করা হয়নি', to_char(cd.duty_date, 'DD/MM'), t.code)
    from cleaning_duties cd
    join roster r on r.id = cd.member_id
    join toilets t on t.id = cd.toilet_id
    cross join p cross join s
    where cd.duty_date between p.starts_on and p.ends_on
      and (cd.status = 'missed' or (cd.status = 'assigned' and cd.duty_date < current_date))
    union all
    -- rule 5: market duty missed
    select r.id, r.full_name, 'missed_market', md.market_date, s.fine_missed_market,
           format('%s তারিখের বাজার করা হয়নি', to_char(md.market_date, 'DD/MM'))
    from market_shoppers ms
    join market_days md on md.id = ms.market_day_id
    join roster r on r.id = ms.member_id
    cross join s
    where md.period_id = p_period and ms.status = 'missed'
  )
  select c.id, c.full_name, c.code, c.due, c.amt, c.reason
  from cand c
  where not exists (
    select 1 from fines f
    where f.period_id = p_period and f.member_id = c.id and f.rule_code = c.code
      and f.ref_date = c.due and f.voided_at is null
  )
  order by c.due, c.full_name
$$;

-- Impose one proposed fine. Runs as the caller, so RLS (edit window) applies.
create or replace function impose_rule_fine(p_period uuid, p_member uuid, p_rule text, p_ref_date date)
returns uuid
language plpgsql set search_path = public as $$
declare c record; v_id uuid;
begin
  select * into c from rule_fine_candidates(p_period) x
  where x.member_id = p_member and x.rule_code = p_rule and x.ref_date = p_ref_date;
  if c.member_id is null then raise exception 'no such pending fine'; end if;
  insert into fines (period_id, member_id, fine_date, reason, amount, imposed_by, rule_code, ref_date)
  values (p_period, p_member, current_date, c.reason_bn, c.amount, current_member_id(), p_rule, p_ref_date)
  returning id into v_id;
  return v_id;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Rule 1: development fee charged automatically in the joining month
-- -----------------------------------------------------------------------------
create or replace function charge_development_fee() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_fee numeric; v_period uuid;
begin
  select development_fee into v_fee from mess_settings where id = 1;
  if new.member_type <> 'boarder' or coalesce(v_fee, 0) <= 0 then return new; end if;
  select id into v_period from billing_periods where new.joined_on between starts_on and ends_on;
  if v_period is null then return new; end if;   -- month not opened yet: open_period() adds it
  insert into member_charges (period_id, member_id, kind, description, amount, created_by)
  values (v_period, new.id, 'development_fee', 'উন্নয়ন ফি (অফেরতযোগ্য) — নিয়ম ১', v_fee, current_member_id());
  return new;
end $$;

create trigger members_development_fee after insert on members
  for each row execute function charge_development_fee();

-- -----------------------------------------------------------------------------
-- 5. Opening a month (admin) + rule 3: suggest last month's newcomers as meal manager
-- -----------------------------------------------------------------------------
create or replace function meal_manager_suggestions(p_year int, p_month int)
returns table (member_id uuid, full_name text, reason_bn text, last_managed date)
language sql stable security definer set search_path = public as $$
  with target as (select make_date(p_year, p_month, 1) d),
  hist as (
    select meal_manager_id mid, max(starts_on) last from billing_periods
    where meal_manager_id is not null group by 1
  )
  select m.id, m.full_name,
         case when m.joined_on >= (t.d - interval '1 month')::date and m.joined_on < t.d
              then 'আগের মাসে যোগ দিয়েছেন — নিয়ম ৩' else 'অনেক দিন ম্যানেজার হননি' end,
         h.last
  from members m cross join target t
  left join hist h on h.mid = m.id
  where m.member_type = 'boarder' and m.status = 'active' and m.joined_on < t.d
  order by (m.joined_on >= (t.d - interval '1 month')::date) desc, h.last nulls first, m.display_order
$$;

create or replace function open_period(p_year int, p_month int, p_meal_manager uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_fee numeric;
begin
  if not is_admin() then raise exception 'only admin can open a month'; end if;
  insert into billing_periods (year, month, meal_manager_id) values (p_year, p_month, p_meal_manager)
  returning id into v_id;
  -- development fee for anyone who joined this month before it was opened (rule 1)
  select development_fee into v_fee from mess_settings where id = 1;
  if v_fee > 0 then
    insert into member_charges (period_id, member_id, kind, description, amount, created_by)
    select v_id, m.id, 'development_fee', 'উন্নয়ন ফি (অফেরতযোগ্য) — নিয়ম ১', v_fee, current_member_id()
    from members m, billing_periods bp
    where bp.id = v_id and m.member_type = 'boarder' and m.joined_on between bp.starts_on and bp.ends_on
      and not exists (select 1 from member_charges c where c.member_id = m.id and c.kind = 'development_fee'
                      and c.voided_at is null);
  end if;
  return v_id;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Rule 10: who has no money left for meals (negative running balance)
-- -----------------------------------------------------------------------------
create or replace function meal_stop_list(p_period uuid)
returns table (member_id uuid, full_name text, balance numeric)
language sql stable security definer set search_path = public as $$
  select c.member_id, c.full_name, c.closing_balance
  from compute_period(p_period) c
  where c.closing_balance < 0
  order by c.closing_balance
$$;

-- -----------------------------------------------------------------------------
-- 7. Rule 2: warn before marking a member past within the minimum stay
-- -----------------------------------------------------------------------------
create or replace function min_stay_warning(p_member uuid, p_leave_on date)
returns text
language sql stable security definer set search_path = public as $$
  select case when p_leave_on < (m.joined_on + make_interval(months => s.min_stay_months))::date
              then format('%s মাস পূর্ণ হয়নি (যোগদান %s) — নিয়ম ২', s.min_stay_months, to_char(m.joined_on, 'DD/MM/YYYY'))
         end
  from members m, mess_settings s where m.id = p_member and s.id = 1
$$;

-- -----------------------------------------------------------------------------
-- 8. Duties: nightly "missed" marking + fair toilet rotation
-- -----------------------------------------------------------------------------
create or replace function mark_missed_duties() returns int
language plpgsql security definer set search_path = public as $$
declare n int; m int;
begin
  update cleaning_duties set status = 'missed'
   where status = 'assigned' and duty_date < current_date;
  get diagnostics n = row_count;
  -- a market day still "planned" two days later was not done
  update market_shoppers ms set status = 'missed'
    from market_days md
   where md.id = ms.market_day_id and ms.status = 'assigned'
     and md.status = 'planned' and md.market_date < current_date - 1;
  get diagnostics m = row_count;
  return n + m;
end $$;
revoke execute on function mark_missed_duties() from public, anon, authenticated;  -- cron/service role only

-- Fill p_weeks weekly slots from p_first_date: whoever cleaned longest ago goes first.
create or replace function generate_cleaning_schedule(p_first_date date, p_weeks int default 6)
returns int
language plpgsql set search_path = public as $$
declare
  v_toilets smallint[];
  v_queue   uuid[];
  v_pos     int := 1;
  v_count   int := 0;
  w int; t smallint; d date;
begin
  if not is_staff() then raise exception 'not allowed'; end if;
  select array_agg(id order by code) into v_toilets from toilets where is_active;
  select array_agg(id order by last_duty nulls first, display_order) into v_queue
  from (
    select m.id, m.display_order,
           (select max(duty_date) from cleaning_duties cd where cd.member_id = m.id
             and cd.status not in ('reassigned', 'cancelled')) last_duty
    from members m where m.member_type = 'boarder' and m.status = 'active'
  ) q;
  if v_queue is null or v_toilets is null then return 0; end if;

  for w in 0 .. p_weeks - 1 loop
    d := p_first_date + w * 7;
    foreach t in array v_toilets loop
      continue when exists (select 1 from cleaning_duties where duty_date = d and toilet_id = t
                            and status not in ('reassigned', 'cancelled'));
      insert into cleaning_duties (duty_date, toilet_id, member_id, created_by)
      values (d, t, v_queue[v_pos], current_member_id());
      v_pos := v_pos % array_length(v_queue, 1) + 1;
      v_count := v_count + 1;
    end loop;
  end loop;
  return v_count;
end $$;

revoke execute on function rule_fine_candidates(uuid), meal_stop_list(uuid) from public, anon;
grant execute on function rule_fine_candidates(uuid), meal_stop_list(uuid), impose_rule_fine(uuid, uuid, text, date),
  meal_manager_suggestions(int, int), open_period(int, int, uuid), min_stay_warning(uuid, date),
  generate_cleaning_schedule(date, int) to authenticated;
