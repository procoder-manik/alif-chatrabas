-- =============================================================================
-- 0024 — Rice per person.
--   * members.rice_lunch_pots / rice_night_pots: how many pots each person eats per meal
--     (default 1 + 1). Rice used is then counted from the meal register automatically.
--   * A day typed on the rice register still wins (now up to 6 pots).
--   * rice_overrides: the manager may set a person's month totals by hand —
--     previous balance, rice deposited and rice used (empty = automatic).
-- =============================================================================

alter table members
  add column if not exists rice_lunch_pots numeric(4,2) not null default 1 check (rice_lunch_pots between 0 and 5),
  add column if not exists rice_night_pots numeric(4,2) not null default 1 check (rice_night_pots between 0 and 5);

alter table rice_entries drop constraint if exists rice_entries_count_check;
alter table rice_entries add constraint rice_entries_count_check check (count between 0 and 6);

create table if not exists rice_overrides (
  period_id    uuid not null references billing_periods(id) on delete cascade,
  member_id    uuid not null references members(id) on delete cascade,
  opening_pots numeric(8,2),
  deposit_pots numeric(8,2) check (deposit_pots >= 0),
  used_pots    numeric(8,2) check (used_pots >= 0),
  note         text,
  updated_by   uuid references members(id),
  updated_at   timestamptz not null default now(),
  primary key (period_id, member_id)
);
create index if not exists rice_overrides_member_idx on rice_overrides (member_id);
alter table rice_overrides enable row level security;
create policy rice_overrides_read on rice_overrides for select to authenticated using (current_member_id() is not null);
create policy rice_overrides_write on rice_overrides for all to authenticated
  using (can_edit_period(period_id)) with check (can_edit_period(period_id));
create trigger audit_rice_overrides after insert or update or delete on rice_overrides
  for each row execute function audit_trigger();

-- Managers set each person's pots per meal.
create or replace function set_rice_pots(p_member uuid, p_lunch numeric, p_night numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (is_top() or is_meal_manager_now() or has_role('online_manager')) then raise exception 'not allowed'; end if;
  update members set rice_lunch_pots = p_lunch, rice_night_pots = p_night, updated_at = now() where id = p_member;
end $$;
revoke execute on function set_rice_pots(uuid, numeric, numeric) from public, anon;
grant execute on function set_rice_pots(uuid, numeric, numeric) to authenticated;

-- compute_period: rice from the register or, if not typed, from meals × each person's pots;
-- month totals from rice_overrides when set.
do $$
declare d text := pg_get_functiondef('public.compute_period(uuid)'::regprocedure);
begin
  if position('rice  as (select r.member_id, sum(r.count) v from rice_entries r where r.period_id = p_period group by 1),' in d) = 0
     or position('coalesce(ob.rice_pots, st.rice_closing, 0) rice' in d) = 0
     or position('round(b.rice_count * x.rice_rate, 2) rice_used,' in d) = 0
     or position('coalesce(dep.pots, 0) dep_pots,' in d) = 0
     or position('  left join adj on adj.member_id = b.id' in d) = 0 then
    raise exception 'compute_period text not as expected';
  end if;
  d := replace(d,
    'rice  as (select r.member_id, sum(r.count) v from rice_entries r where r.period_id = p_period group by 1),',
    'rice  as (
  select k.member_id, sum(coalesce(re.count, au.v, 0)) v
  from (select member_id, entry_date d from rice_entries where period_id = p_period
        union select member_id, meal_date from meal_entries where period_id = p_period) k
  left join rice_entries re on re.member_id = k.member_id and re.entry_date = k.d
  left join (select me.member_id, me.meal_date,
                    (case when me.lunch > 0 then mm.rice_lunch_pots else 0 end)
                  + (case when me.night > 0 then mm.rice_night_pots else 0 end) v
             from meal_entries me join members mm on mm.id = me.member_id
             where me.period_id = p_period) au on au.member_id = k.member_id and au.meal_date = k.d
  group by 1),
rov   as (select * from rice_overrides where period_id = p_period),');
  d := replace(d, 'coalesce(ob.rice_pots, st.rice_closing, 0) rice',
                  'coalesce((select rov.opening_pots from rov where rov.member_id = r.id), ob.rice_pots, st.rice_closing, 0) rice');
  d := replace(d, 'round(b.rice_count * x.rice_rate, 2) rice_used,',
                  'coalesce(rov.used_pots, round(b.rice_count * x.rice_rate, 2)) rice_used,');
  d := replace(d, 'coalesce(dep.pots, 0) dep_pots,', 'coalesce(rov.deposit_pots, dep.pots, 0) dep_pots,');
  d := replace(d, '  left join adj on adj.member_id = b.id', '  left join adj on adj.member_id = b.id
  left join rov on rov.member_id = b.id');
  execute d;
end $$;
