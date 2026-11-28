-- =============================================================================
-- 0011 — Home page toilet rota: the whole month for everyone, plus turns never done (red) for 60 days.
-- =============================================================================
create or replace function public_cleaning_schedule()
returns table(duty_date date, toilet text, full_name text, status duty_status)
language sql stable security definer set search_path to 'public' as $$
  select cd.duty_date, t.code, m.full_name, cd.status
  from cleaning_duties cd
  join toilets t on t.id = cd.toilet_id
  join members m on m.id = cd.member_id
  where cd.status not in ('reassigned', 'cancelled')
    and (cd.duty_date >= least(date_trunc('month', current_date)::date, current_date - 7)
         -- older turns that were never done stay visible (shown in red) for two months
         or (cd.status in ('assigned', 'missed') and cd.duty_date >= current_date - 60))
  order by cd.duty_date, t.code
$$;
