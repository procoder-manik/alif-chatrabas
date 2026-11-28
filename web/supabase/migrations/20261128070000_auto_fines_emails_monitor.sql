-- =============================================================================
-- 0009 — Monitor ≈ admin for managing people, per-month fixed meals, automatic
-- deposit fines (10th and 20th, waivable), and an email outbox sent through Resend.
-- =============================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- 1. Monitor has (almost) the admin's power over people and months.
--    Order: admin > monitor > online manager > meal manager.
-- ---------------------------------------------------------------------------
create or replace function is_top() returns boolean
language sql stable set search_path = public as $$ select is_admin() or has_role('monitor') $$;

create or replace function assign_role(p_role text, p_member uuid, p_from date default current_date, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_role not in ('monitor', 'online_manager', 'dev_manager') then raise exception 'unknown role'; end if;
  p_from := coalesce(p_from, current_date);
  if p_member is not null and not exists (select 1 from members where id = p_member and status = 'active') then
    raise exception 'member not active';
  end if;
  delete from role_assignments where role = p_role and starts_on >= p_from;
  update role_assignments set ends_on = p_from - 1
   where role = p_role and starts_on < p_from and (ends_on is null or ends_on >= p_from);
  if p_member is not null then
    insert into role_assignments (member_id, role, starts_on, note) values (p_member, p_role, p_from, p_note);
  end if;
end $$;

create or replace function set_meal_manager(p_period uuid, p_member uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_member is not null and not exists (select 1 from members where id = p_member and status = 'active' and member_type = 'boarder') then
    raise exception 'member not active';
  end if;
  update billing_periods set meal_manager_id = p_member where id = p_period;
  if not found then raise exception 'period not found'; end if;
end $$;

create or replace function decide_role_request(p_request uuid, p_approve boolean, p_from date default current_date) returns void
language plpgsql security definer set search_path = public as $$
declare r role_requests; v_period uuid;
begin
  if not is_top() then raise exception 'only admin'; end if;
  select * into r from role_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    if r.role = 'meal_manager' then
      select id into v_period from billing_periods where coalesce(p_from, current_date) between starts_on and ends_on;
      if v_period is null then raise exception 'month not open'; end if;
      perform set_meal_manager(v_period, r.member_id);
    else
      perform assign_role(r.role, r.member_id, coalesce(p_from, current_date), r.note);
    end if;
  end if;
  update role_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = p_request;
end $$;

create or replace function decide_member_link(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare r member_link_requests;
begin
  if not is_top() then raise exception 'only admin'; end if;
  select * into r from member_link_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    update members set user_id = r.user_id, email = coalesce(email, r.email), updated_at = now()
     where id = r.member_id and user_id is null;
    if not found then raise exception 'profile already linked'; end if;
    if r.requested_role is not null then
      insert into role_requests (member_id, role, note) values (r.member_id, r.requested_role, 'নিবন্ধনের সময় চাওয়া')
      on conflict (member_id, role) where status = 'pending' do nothing;
    end if;
  end if;
  update member_link_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = p_request;
end $$;

create or replace function open_period(p_year integer, p_month integer, p_meal_manager uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_fee numeric;
begin
  if not is_top() then raise exception 'only admin can open a month'; end if;
  insert into billing_periods (year, month, meal_manager_id) values (p_year, p_month, p_meal_manager)
  returning id into v_id;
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

drop policy if exists link_req_own_read on member_link_requests;
create policy link_req_own_read on member_link_requests for select to authenticated using (user_id = auth.uid() or is_top());
drop policy if exists link_req_admin on member_link_requests;
create policy link_req_admin on member_link_requests for update to authenticated using (is_top()) with check (is_top());

-- ---------------------------------------------------------------------------
-- 2. Fixed (minimum) meals per month: 14 by default, a month can use 13 or 12
--    (e.g. when the khala missed days). The manager of that month can change it.
-- ---------------------------------------------------------------------------
alter table billing_periods add column min_billable_meals numeric check (min_billable_meals between 0 and 31);

create or replace function set_fixed_meals(p_period uuid, p_meals numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (is_top() or exists (select 1 from billing_periods where id = p_period and meal_manager_id = current_member_id())) then
    raise exception 'not allowed';
  end if;
  if exists (select 1 from billing_periods where id = p_period and status <> 'open') and not is_admin() then
    raise exception 'month closed';
  end if;
  update billing_periods set min_billable_meals = p_meals where id = p_period;
end $$;
revoke execute on function set_fixed_meals(uuid, numeric) from public, anon;
grant execute on function set_fixed_meals(uuid, numeric) to authenticated;

create or replace function compute_period(p_period uuid)
 returns table(member_id uuid, full_name text, opening_balance numeric, deposits numeric, own_meals numeric, billable_meals numeric,
               guest_meals numeric, meal_rate numeric, meal_cost numeric, guest_cost numeric, extra_share numeric, fines numeric,
               room_rent numeric, other_charges numeric, adjustments numeric, total_cost numeric, closing_balance numeric,
               rice_opening numeric, rice_deposit numeric, rice_used numeric, rice_closing numeric, total_market numeric,
               total_meals numeric, total_extra numeric, member_count integer, extra_per_member numeric, rice_per_count numeric)
 language sql stable security definer set search_path to 'public'
as $function$
with p as (
  select * from billing_periods where id = p_period
),
s as (select * from mess_settings where id = 1),
prev as (
  select bp.id from billing_periods bp, p
  where bp.starts_on < p.starts_on
  order by bp.starts_on desc limit 1
),
roster as (
  select m.id, m.full_name,
         (m.joined_on <= p.starts_on and (m.left_on is null or m.left_on >= p.ends_on)) as full_month
  from members m, p
  where m.member_type = 'boarder'
    and m.joined_on <= p.ends_on
    and (m.left_on is null or m.left_on >= p.starts_on)
),
meal  as (select me.member_id, sum(me.lunch + me.night) v from meal_entries me where me.period_id = p_period group by 1),
guest as (select g.host_member_id member_id, sum(g.count) * (select slot_meal_value from s) v
          from guest_meals g where g.period_id = p_period group by 1),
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
         case when r.full_month then greatest(coalesce(meal.v, 0), coalesce(p.min_billable_meals, s.min_billable_meals))
              else coalesce(meal.v, 0) end billable,
         coalesce(guest.v, 0) guest,
         coalesce(rice.v, 0) rice_count
  from roster r cross join s cross join p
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
$function$;

-- ---------------------------------------------------------------------------
-- 3. Deposit fines (৳50 each, settings.fine_late_deposit):
--    by the 10th — (a) last month's dues paid, (b) at least ৳1000 to the new manager;
--    by the 20th — enough for max(fixed meals, meals eaten by the 20th) × current rate + extra share.
--    A fine that was waived or cancelled is never proposed again for the same deadline.
-- ---------------------------------------------------------------------------
alter table mess_settings add column auto_deposit_fines boolean not null default true;

create or replace function rule_fine_candidates(p_period uuid)
returns table(member_id uuid, full_name text, rule_code text, ref_date date, amount numeric, reason_bn text)
language sql stable security definer set search_path to 'public'
as $$
  with p as (select * from billing_periods where id = p_period),
  s as (select * from mess_settings where id = 1),
  prev as (select bp.id from billing_periods bp, p where bp.starts_on < p.starts_on and bp.status <> 'open'
           order by bp.starts_on desc limit 1),
  roster as (
    select m.id, m.full_name, m.joined_on,
           (m.joined_on <= p.starts_on) full_month
    from members m, p
    where m.member_type = 'boarder' and m.joined_on <= p.ends_on
      and (m.left_on is null or m.left_on >= p.starts_on)
  ),
  owed as (select st.member_id, -st.closing_balance amt from member_statements st
           where st.period_id = (select id from prev) and st.is_current and st.closing_balance < 0),
  d10 as (select make_date(p.year, p.month, s.deposit_due_day_1) due from p, s),
  d20 as (select make_date(p.year, p.month, s.deposit_due_day_2) due from p, s),
  rate as (select coalesce(max(c.meal_rate), 0) rate, coalesce(max(c.extra_per_member), 0) extra from compute_period(p_period) c),
  dep_by as (
    select r.id,
           coalesce(sum(dp.amount) filter (where dp.deposited_on <= (select due from d10)), 0) by10,
           coalesce(sum(dp.amount) filter (where dp.deposited_on <= (select due from d20)), 0) by20
    from roster r
    left join deposits dp on dp.member_id = r.id and dp.period_id = p_period and dp.voided_at is null
    group by r.id
  ),
  meals20 as (
    select me.member_id, sum(me.lunch + me.night) v from meal_entries me
    where me.period_id = p_period and me.meal_date <= (select due from d20) group by 1
  ),
  cand as (
    -- (a) last month's dues by the 10th
    select r.id, r.full_name, 'deposit_prev_due'::text code, d10.due, s.fine_late_deposit amt,
           format('%s তারিখের মধ্যে আগের মাসের বকেয়া ৳%s শোধ হয়নি (জমা ৳%s)', extract(day from d10.due), o.amt::int, db.by10::int) reason
    from roster r join owed o on o.member_id = r.id join dep_by db on db.id = r.id cross join d10 cross join s
    where d10.due < current_date and r.joined_on <= d10.due and db.by10 < o.amt
    union all
    -- (b) ৳1000 to the new manager by the 10th (on top of any old dues)
    select r.id, r.full_name, 'deposit_new_manager', d10.due, s.fine_late_deposit,
           format('%s তারিখের মধ্যে নতুন ম্যানেজারকে ন্যূনতম ৳%s জমা হয়নি', extract(day from d10.due), s.deposit_due_amount_1::int)
    from roster r join dep_by db on db.id = r.id left join owed o on o.member_id = r.id cross join d10 cross join s
    where d10.due < current_date and r.joined_on <= d10.due and db.by10 - coalesce(o.amt, 0) < s.deposit_due_amount_1
    union all
    -- (c) by the 20th: fixed (or actual, if more) meals × rate + extra share
    select r.id, r.full_name, 'deposit_20th', d20.due, s.fine_late_deposit,
           format('%s তারিখের মধ্যে অন্তত ৳%s জমা দরকার ছিল (%s মিল × ৳%s + অতিরিক্ত ৳%s), জমা ৳%s',
                  extract(day from d20.due), need.v::int,
                  need.meals, rate.rate, rate.extra::int, (db.by20 - coalesce(o.amt, 0))::int)
    from roster r join dep_by db on db.id = r.id left join owed o on o.member_id = r.id
    left join meals20 m20 on m20.member_id = r.id
    cross join d20 cross join s cross join rate cross join p
    cross join lateral (
      select case when r.full_month then greatest(coalesce(m20.v, 0), coalesce(p.min_billable_meals, s.min_billable_meals))
                  else coalesce(m20.v, 0) end meals
    ) mm
    cross join lateral (select mm.meals, round(mm.meals * rate.rate + rate.extra) v) need
    where d20.due < current_date and r.joined_on <= d20.due and rate.rate > 0
      and db.by20 - coalesce(o.amt, 0) < need.v
    union all
    select r.id, r.full_name, 'missed_cleaning', cd.duty_date, s.fine_missed_cleaning,
           format('%s তারিখে টয়লেট %s পরিষ্কার করা হয়নি', to_char(cd.duty_date, 'DD/MM'), t.code)
    from cleaning_duties cd
    join roster r on r.id = cd.member_id
    join toilets t on t.id = cd.toilet_id
    cross join p cross join s
    where cd.duty_date between p.starts_on and p.ends_on
      and (cd.status = 'missed' or (cd.status = 'assigned' and cd.duty_date < current_date))
    union all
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
    where f.period_id = p_period and f.member_id = c.id and f.rule_code = c.code and f.ref_date = c.due
  )
  order by c.due, c.full_name
$$;

-- Runs every night: imposes the deposit fines of the current month automatically.
create or replace function auto_impose_deposit_fines() returns integer
language plpgsql security definer set search_path = public as $$
declare v_period uuid; n int := 0;
begin
  if not (select auto_deposit_fines from mess_settings where id = 1) then return 0; end if;
  select id into v_period from billing_periods where current_date between starts_on and ends_on and status = 'open';
  if v_period is null then return 0; end if;
  insert into fines (period_id, member_id, fine_date, reason, amount, imposed_by, rule_code, ref_date)
  select v_period, c.member_id, current_date, 'স্বয়ংক্রিয়: ' || c.reason_bn, c.amount, null, c.rule_code, c.ref_date
  from rule_fine_candidates(v_period) c
  where c.rule_code in ('deposit_prev_due', 'deposit_new_manager', 'deposit_20th')
    -- only deadlines that just passed: old ones (e.g. before deposits were entered in the app) stay proposals
    and c.ref_date >= current_date - 3;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function auto_impose_deposit_fines() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Emails: an outbox filled by triggers, sent by a scheduled job through Resend.
--    Needs two Vault secrets set by the admin in Supabase: resend_api_key, email_from
--    (optional: site_url). Without them emails wait in the outbox.
-- ---------------------------------------------------------------------------
create table email_outbox (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid references members(id) on delete cascade,
  to_email    text not null,
  kind        text not null,          -- welcome | fine | due
  ref         text not null,          -- de-duplicates: one email per (kind, member, ref)
  subject     text not null,
  body_html   text not null,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz,
  request_id  bigint,
  error       text,
  unique (kind, member_id, ref)
);
alter table email_outbox enable row level security;
create policy outbox_read on email_outbox for select to authenticated using (is_top() or member_id = current_member_id());

create or replace function member_email(p_member uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(m.email, ''), u.email) from members m left join auth.users u on u.id = m.user_id where m.id = p_member
$$;
revoke execute on function member_email(uuid) from public, anon, authenticated;

create or replace function queue_email(p_member uuid, p_kind text, p_ref text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_to text := member_email(p_member); v_name text; v_site text;
begin
  if v_to is null then return; end if;
  select full_name into v_name from members where id = p_member;
  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url';
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (p_member, v_to, p_kind, p_ref, p_subject,
    '<div style="font-family:Hind Siliguri,Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e6ebf3;border-radius:16px;overflow:hidden">'
    || '<div style="background:linear-gradient(125deg,#1d4ed8,#2563eb,#06b6d4);color:#fff;padding:20px 24px;font-size:20px;font-weight:700">আলিফ ছাত্রাবাস</div>'
    || '<div style="padding:24px;color:#0f1b3d;font-size:15px;line-height:1.7">'
    || 'প্রিয় ' || coalesce(v_name, 'সদস্য') || ',<br><br>' || p_body
    || case when v_site is not null then '<br><br><a href="' || v_site || '/dashboard/me" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">আমার হিসাব দেখুন</a>' else '' end
    || '<br><br><span style="color:#64748b;font-size:13px">এটি স্বয়ংক্রিয় ইমেইল — উত্তর দেওয়ার দরকার নেই।</span></div></div>')
  on conflict (kind, member_id, ref) do nothing;
end $$;
revoke execute on function queue_email(uuid, text, text, text, text) from public, anon, authenticated;

-- a fine → email
create or replace function trg_fine_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform queue_email(new.member_id, 'fine', new.id::text,
    'জরিমানা: ৳' || new.amount::int || ' — আলিফ ছাত্রাবাস',
    'আপনার নামে <b>৳' || new.amount::int || '</b> জরিমানা যোগ হয়েছে।<br>কারণ: ' || new.reason
    || '<br><br>ভুল মনে হলে বা ১–২ দিনের মধ্যে টাকা দিয়ে থাকলে মিল ম্যানেজারকে জানান — তিনি মওকুফ করতে পারবেন।');
  return new;
end $$;
create trigger fines_email after insert on fines for each row execute function trg_fine_email();

-- month closed with money owed → email
create or replace function trg_due_email() returns trigger
language plpgsql security definer set search_path = public as $$
declare p billing_periods; s mess_settings;
begin
  if not new.is_current or new.closing_balance >= 0 then return new; end if;
  select * into p from billing_periods where id = new.period_id;
  select * into s from mess_settings where id = 1;
  perform queue_email(new.member_id, 'due', new.period_id::text,
    'বকেয়া ৳' || (-new.closing_balance)::int || ' — ' || p.month || '/' || p.year || ' মাসের হিসাব',
    p.month || '/' || p.year || ' মাসের হিসাব বন্ধ হয়েছে। আপনার বকেয়া <b>৳' || (-new.closing_balance)::int || '</b>।'
    || '<br>মোট খরচ ৳' || new.total_cost::int || ', জমা ৳' || new.deposits::int || '।'
    || '<br><br>পরের মাসের ' || s.deposit_due_day_1 || ' তারিখের মধ্যে বকেয়া শোধ না করলে ৳' || s.fine_late_deposit::int || ' জরিমানা হবে।');
  return new;
end $$;
create trigger statements_due_email after insert on member_statements for each row execute function trg_due_email();

-- login linked to a profile → welcome email
create or replace function trg_welcome_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.user_id is null and new.user_id is not null then
    perform queue_email(new.id, 'welcome', 'welcome',
      'স্বাগতম — আলিফ ছাত্রাবাসের পোর্টালে আপনার অ্যাকাউন্ট চালু হয়েছে',
      'আপনার অ্যাকাউন্ট মেসের খাতার সঙ্গে যুক্ত হয়েছে। এখন থেকে নিজের মিল, জমা, ব্যালেন্স ও দায়িত্ব দেখতে পারবেন।'
      || '<br>প্রোফাইলে ছবি, মোবাইল ও রক্তের গ্রুপ দিয়ে রাখুন।'
      || '<br><br>কোনো বকেয়া বা জরিমানা হলে এই ইমেইলে জানানো হবে।');
  end if;
  return new;
end $$;
create trigger members_welcome_email after update of user_id on members for each row execute function trg_welcome_email();

-- Sender: Resend HTTP API via pg_net (fire-and-forget; request id kept for checking).
create or replace function send_pending_emails(p_limit int default 40) returns integer
language plpgsql security definer set search_path = public as $$
declare v_key text; v_from text; e email_outbox; n int := 0; v_req bigint;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  select decrypted_secret into v_from from vault.decrypted_secrets where name = 'email_from';
  if v_key is null or v_from is null then return 0; end if;
  for e in select * from email_outbox where sent_at is null order by created_at limit p_limit loop
    select net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object('from', v_from, 'to', jsonb_build_array(e.to_email), 'subject', e.subject, 'html', e.body_html)
    ) into v_req;
    update email_outbox set sent_at = now(), request_id = v_req where id = e.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function send_pending_emails(int) from public, anon, authenticated;

-- What the admin/monitor sees on the Managers page.
create or replace function email_status()
returns table (configured boolean, queued bigint, sent_7d bigint)
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'resend_api_key')
         and exists (select 1 from vault.decrypted_secrets where name = 'email_from'),
         (select count(*) from email_outbox where sent_at is null),
         (select count(*) from email_outbox where sent_at > now() - interval '7 days')
  where is_top()
$$;
revoke execute on function email_status() from public, anon;
grant execute on function email_status() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Schedules (UTC): fines every night at 00:30 Dhaka, emails every 15 minutes.
-- ---------------------------------------------------------------------------
select cron.schedule('alif-deposit-fines', '30 18 * * *', 'select public.auto_impose_deposit_fines()');
select cron.schedule('alif-send-emails', '*/15 * * * *', 'select public.send_pending_emails()');
