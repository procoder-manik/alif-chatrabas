-- =============================================================================
-- 0041 — Rice used from meals is rounded to the nearest half pot (38.25 → 38.5), so balances
--   come out in whole or half pots.
-- =============================================================================
do $$
declare d text := pg_get_functiondef('public.compute_period(uuid)'::regprocedure);
declare a text := 'round(b.own * (select mm.rice_lunch_pots + mm.rice_night_pots from members mm where mm.id = b.id), 2)';
begin
  if position(a in d) = 0 then raise exception 'compute_period text not as expected'; end if;
  d := replace(d, a, 'round(b.own * (select mm.rice_lunch_pots + mm.rice_night_pots from members mm where mm.id = b.id) * 2) / 2');
  execute d;
end $$;
