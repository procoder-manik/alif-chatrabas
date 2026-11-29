-- =============================================================================
-- 0034 — "Meal days" are market days with money entered (done or approved), not days in the
--   daily meal sheet. Once there are as many as the fixed meals (14), everyone below it counts
--   as 14; above it, their own count. November 2026 no longer needs its hand-set 14.
-- =============================================================================
do $$
declare src text;
begin
  src := pg_get_functiondef('compute_period'::regproc);
  src := replace(src,
    'mdays as (select count(distinct me.meal_date) n from meal_entries me
           where me.period_id = p_period and me.lunch + me.night > 0),',
    'mdays as (select count(distinct md.market_date) n from market_days md
           where md.period_id = p_period and md.deleted_at is null
             and md.status in (''done'', ''approved'') and coalesce(md.actual_amount, 0) > 0),');
  if position('count(distinct md.market_date)' in src) = 0 then raise exception 'patch did not apply'; end if;
  execute src;
end $$;

create or replace function period_meal_days(p_period uuid)
returns table(meal_days int, min_meals numeric, min_active boolean)
language sql stable security definer set search_path = public as $$
  select d.n::int, coalesce(p.min_billable_meals, s.min_billable_meals),
         p.min_billable_meals is not null or d.n >= s.min_billable_meals
  from (select count(distinct market_date) n from market_days
         where period_id = p_period and deleted_at is null
           and status in ('done', 'approved') and coalesce(actual_amount, 0) > 0) d,
       billing_periods p, mess_settings s
  where p.id = p_period and s.id = 1
$$;

update billing_periods set min_billable_meals = null where year = 2026 and month = 11 and min_billable_meals = 14;
