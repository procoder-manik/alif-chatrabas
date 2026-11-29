-- =============================================================================
-- 0029 — Meal and rice holds, and fines once a month.
--   * Rice: owing more than 20 pots → meals keep going, but no rice in them.
--   * Money: owing more than ৳200 (what was eaten so far − what was paid; after the 20th at least
--     the fixed meals count) → no new meals. A manager can let either one go on for the month.
--   Holds and automatic fines start with December 2026 (November's deposits were not all in the app).
--   * Fines, each at most once a month: toilet not cleaned ৳50, market not done ৳50,
--     after the 20th more than ৳200 short ৳100. The 10th is a reminder only.
-- =============================================================================

alter table mess_settings
  add column if not exists rice_owed_limit numeric not null default 20,
  add column if not exists money_owed_limit numeric not null default 200;
update mess_settings set fine_missed_market = 50, fine_late_deposit = 100 where id = 1;

create table if not exists meal_hold_overrides (
  period_id  uuid not null references billing_periods(id) on delete cascade,
  member_id  uuid not null references members(id) on delete cascade,
  allow_meal boolean not null default false,
  allow_rice boolean not null default false,
  updated_by uuid references members(id),
  updated_at timestamptz not null default now(),
  primary key (period_id, member_id)
);
alter table meal_hold_overrides enable row level security;
create policy meal_hold_overrides_read on meal_hold_overrides for select to authenticated using (true);

-- Who is held this month, and how far behind they are (positive = owes).
create or replace function member_holds(p_period uuid)
returns table(member_id uuid, full_name text, money_due numeric, rice_due numeric,
              meal_held boolean, rice_held boolean, allow_meal boolean, allow_rice boolean)
language sql stable security definer set search_path = public as $$
  with s as (select * from mess_settings where id = 1),
  p as (select * from billing_periods where id = p_period),
  today as (select (now() at time zone 'Asia/Dhaka')::date d),
  c as (select * from compute_period(p_period))
  select c.member_id, c.full_name,
         -- before the 20th only what was really eaten; from the 20th the fixed meals too
         round(-c.closing_balance - case when (select d from today) <= make_date(p.year, p.month, s.deposit_due_day_2)
                                         then c.meal_cost - round(c.own_meals * c.meal_rate, 0) else 0 end, 0) money_due,
         -c.rice_closing rice_due,
         (-c.closing_balance - case when (select d from today) <= make_date(p.year, p.month, s.deposit_due_day_2)
                                    then c.meal_cost - round(c.own_meals * c.meal_rate, 0) else 0 end) > s.money_owed_limit
           and not coalesce(o.allow_meal, false) and p.starts_on >= date '2026-12-01' meal_held,
         -c.rice_closing > s.rice_owed_limit and not coalesce(o.allow_rice, false) and p.starts_on >= date '2026-12-01' rice_held,
         coalesce(o.allow_meal, false), coalesce(o.allow_rice, false)
  from c cross join s cross join p
  join members m on m.id = c.member_id and m.status = 'active'
  left join meal_hold_overrides o on o.period_id = p_period and o.member_id = c.member_id
$$;
revoke execute on function member_holds(uuid) from public, anon;
grant execute on function member_holds(uuid) to authenticated;

create or replace function set_meal_hold_override(p_period uuid, p_member uuid, p_allow_meal boolean, p_allow_rice boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (is_top() or can_edit_period(p_period)) then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into meal_hold_overrides (period_id, member_id, allow_meal, allow_rice, updated_by)
  values (p_period, p_member, p_allow_meal, p_allow_rice, current_member_id())
  on conflict (period_id, member_id) do update
    set allow_meal = excluded.allow_meal, allow_rice = excluded.allow_rice,
        updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke execute on function set_meal_hold_override(uuid, uuid, boolean, boolean) from public, anon;
grant execute on function set_meal_hold_override(uuid, uuid, boolean, boolean) to authenticated;

-- Fine candidates: one per rule per member per month (ref_date = first day of the month).
create or replace function rule_fine_candidates(p_period uuid)
returns table(member_id uuid, full_name text, rule_code text, ref_date date, amount numeric, reason_bn text)
language sql stable security definer set search_path = public as $$
  with p as (select * from billing_periods where id = p_period),
  s as (select * from mess_settings where id = 1),
  today as (select (now() at time zone 'Asia/Dhaka')::date d),
  roster as (
    select m.id, m.full_name, m.joined_on from members m, p
    where m.member_type = 'boarder' and m.status = 'active' and m.joined_on <= p.ends_on
  ),
  cand as (
    select r.id, r.full_name, 'deposit_20th'::text code, s.fine_late_deposit amt,
           format('%s তারিখের পর মিলের টাকা ৳%s কম জমা (সীমা ৳%s)', s.deposit_due_day_2, h.money_due::int, s.money_owed_limit::int) reason
    from roster r join member_holds(p_period) h on h.member_id = r.id cross join s cross join p cross join today
    where today.d > make_date(p.year, p.month, s.deposit_due_day_2) and h.money_due > s.money_owed_limit
    union all
    select r.id, r.full_name, 'missed_cleaning', s.fine_missed_cleaning,
           'টয়লেট পরিষ্কার করা হয়নি (' || string_agg(to_char(cd.duty_date, 'DD/MM'), ', ' order by cd.duty_date) || ')'
    from cleaning_duties cd join roster r on r.id = cd.member_id cross join p cross join s cross join today
    where cd.duty_date between p.starts_on and p.ends_on
      and (cd.status = 'missed' or (cd.status = 'assigned' and cd.duty_date < today.d - 1))
    group by r.id, r.full_name, s.fine_missed_cleaning
    union all
    select r.id, r.full_name, 'missed_market', s.fine_missed_market,
           'বাজার করা হয়নি (' || string_agg(to_char(md.market_date, 'DD/MM'), ', ' order by md.market_date) || ')'
    from market_shoppers ms join market_days md on md.id = ms.market_day_id
    join roster r on r.id = ms.member_id cross join s
    where md.period_id = p_period and ms.status = 'missed'
    group by r.id, r.full_name, s.fine_missed_market
  )
  select c.id, c.full_name, c.code, p.starts_on, c.amt, c.reason
  from cand c cross join p
  where not exists (   -- once a month; a waived fine is not imposed again
    select 1 from fines f where f.period_id = p_period and f.member_id = c.id and f.rule_code = c.code
  )
  order by c.full_name
$$;

create or replace function auto_impose_deposit_fines() returns integer
language plpgsql security definer set search_path = public as $$
declare v_period uuid; n int := 0;
begin
  if not (select auto_deposit_fines from mess_settings where id = 1) then return 0; end if;
  -- the new rules start with December 2026; earlier months keep their fines as proposals on the fines page
  select id into v_period from billing_periods
   where (now() at time zone 'Asia/Dhaka')::date between starts_on and ends_on and status = 'open'
     and starts_on >= date '2026-12-01';
  if v_period is null then return 0; end if;
  insert into fines (period_id, member_id, fine_date, reason, amount, imposed_by, rule_code, ref_date)
  select v_period, c.member_id, (now() at time zone 'Asia/Dhaka')::date, 'স্বয়ংক্রিয়: ' || c.reason_bn, c.amount, null, c.rule_code, c.ref_date
  from rule_fine_candidates(v_period) c
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function auto_impose_deposit_fines() from public, anon, authenticated;
