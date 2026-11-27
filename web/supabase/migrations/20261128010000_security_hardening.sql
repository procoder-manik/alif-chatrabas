-- =============================================================================
-- 0003 — Supabase security advisor fixes + Bangladesh time
-- =============================================================================

-- "Today" must be Bangladesh's date (UTC+6), not UTC: edit window, deadlines, today's meals.
alter database postgres set timezone to 'Asia/Dhaka';

-- 1. Fixed search_path on the two helpers that lacked it
create or replace function is_admin() returns boolean
language sql stable set search_path = public as $$ select has_role('admin') $$;

create or replace function is_staff() returns boolean
language sql stable set search_path = public as $$
  select is_admin() or has_role('monitor') or has_role('online_manager')
      or has_role('dev_manager') or is_meal_manager_now()
$$;

-- 2. Public data: functions that return only safe columns, instead of owner-run views
drop view public_member_cards, public_manager_history, public_cleaning_schedule,
          public_home_stats, public_today_market, public_electricity_bill, public_ticker;

create function public_member_cards()
returns table (id uuid, full_name text, full_name_bn text, member_type member_type, status member_status,
               photo_path text, education text, institution text, bio text, socials jsonb, display_order int,
               joined_on date, left_on date, phone text, whatsapp text, email text,
               current_roles text[], is_current_meal_manager boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, m.full_name_bn, m.member_type, m.status, m.photo_path,
         m.education, m.institution, m.bio, m.socials, m.display_order, m.joined_on, m.left_on,
         case when m.show_contact_public then m.phone end,
         case when m.show_contact_public then m.whatsapp end,
         case when m.show_contact_public then m.email end,
         (select array_agg(ra.role order by ra.role) from role_assignments ra
           where ra.member_id = m.id and ra.role <> 'admin'
             and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)),
         exists (select 1 from billing_periods bp where bp.meal_manager_id = m.id
                 and current_date between bp.starts_on and bp.ends_on)
  from members m
  order by m.display_order
$$;

create function public_manager_history()
returns table (role text, member_id uuid, full_name text, photo_path text, starts_on date, ends_on date, is_current boolean)
language sql stable security definer set search_path = public as $$
  select ra.role, ra.member_id, m.full_name, m.photo_path, ra.starts_on, ra.ends_on,
         (ra.ends_on is null or ra.ends_on >= current_date)
  from role_assignments ra join members m on m.id = ra.member_id
  where ra.role <> 'admin'
  union all
  select 'meal_manager', bp.meal_manager_id, m.full_name, m.photo_path, bp.starts_on, bp.ends_on,
         current_date between bp.starts_on and bp.ends_on
  from billing_periods bp join members m on m.id = bp.meal_manager_id
  order by 7 desc, 5 desc
$$;

create function public_cleaning_schedule()
returns table (duty_date date, toilet text, full_name text, status duty_status)
language sql stable security definer set search_path = public as $$
  select cd.duty_date, t.code, m.full_name, cd.status
  from cleaning_duties cd
  join toilets t on t.id = cd.toilet_id
  join members m on m.id = cd.member_id
  where cd.status not in ('reassigned', 'cancelled')
    and cd.duty_date >= current_date - 7
  order by cd.duty_date, t.code
$$;

create function public_home_stats()
returns table (active_members bigint, total_rooms bigint, month_meals numeric, today_lunch numeric,
               today_night numeric, month_market numeric, current_meal_rate numeric)
language sql stable security definer set search_path = public as $$
  with cur as (select id from billing_periods where current_date between starts_on and ends_on)
  select
    (select count(*) from members where status = 'active' and member_type = 'boarder'),
    (select count(*) from rooms where is_active),
    (select coalesce(sum(lunch + night), 0) from meal_entries where period_id = (select id from cur)),
    (select coalesce(sum(lunch), 0) from meal_entries where meal_date = current_date),
    (select coalesce(sum(night), 0) from meal_entries where meal_date = current_date),
    (select coalesce(sum(actual_amount), 0) from market_days
      where period_id = (select id from cur) and status in ('done', 'approved')),
    (select c.meal_rate from cur, compute_period(cur.id) c limit 1)
$$;

create function public_today_market()
returns table (market_date date, status market_status, actual_amount numeric, shoppers text[])
language sql stable security definer set search_path = public as $$
  select md.market_date, md.status, md.actual_amount,
         array_agg(m.full_name) filter (where ms.status in ('assigned', 'done'))
  from market_days md
  left join market_shoppers ms on ms.market_day_id = md.id
  left join members m on m.id = ms.member_id
  where md.market_date between current_date and current_date + 1
  group by md.id
  order by md.market_date
$$;

create function public_electricity_bill()
returns table (amount numeric, due_date date, status bill_status, paid_on date, expense_date date)
language sql stable security definer set search_path = public as $$
  select se.amount, se.due_date, se.status, se.paid_on, se.expense_date
  from shared_expenses se join expense_categories ec on ec.id = se.category_id
  where ec.code = 'electricity' and se.voided_at is null
  order by se.expense_date desc limit 1
$$;

create function public_ticker()
returns table (title_bn text, title_en text, priority notice_priority, starts_at timestamptz)
language sql stable security definer set search_path = public as $$
  select title_bn, title_en, priority, starts_at from notices
  where is_public and show_in_ticker and starts_at <= now() and (expires_at is null or expires_at > now())
  order by starts_at desc
$$;

drop function public_current_meal_rate();

-- 3. Execute rights: logged-out visitors get only the public_* functions plus the three
--    RLS helpers that public-table policies evaluate (they return null/false for them).
do $$
declare f text;
begin
  foreach f in array array[
    'can_edit_period(uuid)', 'complete_market_day(uuid, numeric, text[])', 'is_meal_manager_now()',
    'link_member_by_email()', 'mark_cleaning_done(uuid)', 'meal_manager_suggestions(integer, integer)',
    'min_stay_warning(uuid, date)', 'my_roles()', 'open_period(integer, integer, uuid)',
    'update_my_profile(text, text, text, text, text, text, jsonb, text, boolean)',
    'impose_rule_fine(uuid, uuid, text, date)', 'generate_cleaning_schedule(date, integer)', 'is_staff()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- trigger functions are never called directly
  foreach f in array array['audit_trigger()', 'charge_development_fee()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

grant execute on function public_member_cards(), public_manager_history(), public_cleaning_schedule(),
  public_home_stats(), public_today_market(), public_electricity_bill(), public_ticker()
  to anon, authenticated;
