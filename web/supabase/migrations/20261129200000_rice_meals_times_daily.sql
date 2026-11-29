-- =============================================================================
-- 0040 — Rice used = the month's meals (with hand fixes) × the person's pots per day
--   (lunch + night/morning). A month total typed by hand on the rice page still wins.
-- =============================================================================
do $$
declare d text := pg_get_functiondef('public.compute_period(uuid)'::regprocedure);
declare a text := 'coalesce(rov.used_pots, round(b.rice_count * x.rice_rate, 2)) rice_used,';
begin
  if position(a in d) = 0 then raise exception 'compute_period text not as expected'; end if;
  d := replace(d, a, 'coalesce(rov.used_pots, round(b.own * (select mm.rice_lunch_pots + mm.rice_night_pots from members mm where mm.id = b.id), 2)) rice_used,');
  -- also a day's rice from meals (used for the cooked-rice share)
  d := replace(d, '(case when me.lunch > 0 then mm.rice_lunch_pots else 0 end)
                  + (case when me.night > 0 then mm.rice_night_pots else 0 end) v',
               '(me.lunch + me.night) * (mm.rice_lunch_pots + mm.rice_night_pots) v');
  execute d;
end $$;
