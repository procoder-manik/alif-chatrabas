-- =============================================================================
-- 0033 — The fixed minimum (14 meals) counts only once the mess has had that many meal days.
--   A meal day is a date on which anyone ate. Days the kitchen was closed don't count, so if it
--   was closed 3 days, the minimum starts on about the 17th–18th. Before that everyone pays for
--   what they really ate.
-- =============================================================================
do $$
declare src text;
begin
  src := pg_get_functiondef('compute_period'::regproc);
  src := replace(src,
    'rov   as (select * from rice_overrides where period_id = p_period),',
    'mdays as (select count(distinct me.meal_date) n from meal_entries me
           where me.period_id = p_period and me.lunch + me.night > 0),
rov   as (select * from rice_overrides where period_id = p_period),');
  src := replace(src,
    'case when r.full_month then greatest(coalesce(meal.v, 0), coalesce(p.min_billable_meals, s.min_billable_meals))',
    'case when r.full_month and (select n from mdays) >= coalesce(p.min_billable_meals, s.min_billable_meals)
              then greatest(coalesce(meal.v, 0), coalesce(p.min_billable_meals, s.min_billable_meals))');
  if position('mdays' in src) = 0 or position('(select n from mdays)' in src) = 0 then
    raise exception 'compute_period patch did not apply';
  end if;
  execute src;
end $$;

-- How many meal days so far, and the minimum in force (for the meal page).
create or replace function period_meal_days(p_period uuid)
returns table(meal_days int, min_meals numeric, min_active boolean)
language sql stable security definer set search_path = public as $$
  select d.n::int, m.v, d.n >= m.v
  from (select count(distinct meal_date) n from meal_entries where period_id = p_period and lunch + night > 0) d,
       (select coalesce(p.min_billable_meals, s.min_billable_meals) v
          from billing_periods p, mess_settings s where p.id = p_period and s.id = 1) m
$$;
revoke execute on function period_meal_days(uuid) from public, anon;
grant execute on function period_meal_days(uuid) to authenticated;

-- A fixed meal set by hand for the month (set_fixed_meals) turns the minimum on right away —
-- needed for November 2026, whose daily sheet in the app starts on the 28th.
do $$
declare src text;
begin
  src := pg_get_functiondef('compute_period'::regproc);
  src := replace(src,
    'case when r.full_month and (select n from mdays) >= coalesce(p.min_billable_meals, s.min_billable_meals)',
    'case when r.full_month and (p.min_billable_meals is not null or (select n from mdays) >= s.min_billable_meals)');
  if position('p.min_billable_meals is not null' in src) = 0 then raise exception 'patch did not apply'; end if;
  execute src;
end $$;

create or replace function period_meal_days(p_period uuid)
returns table(meal_days int, min_meals numeric, min_active boolean)
language sql stable security definer set search_path = public as $$
  select d.n::int, coalesce(p.min_billable_meals, s.min_billable_meals),
         p.min_billable_meals is not null or d.n >= s.min_billable_meals
  from (select count(distinct meal_date) n from meal_entries where period_id = p_period and lunch + night > 0) d,
       billing_periods p, mess_settings s
  where p.id = p_period and s.id = 1
$$;
