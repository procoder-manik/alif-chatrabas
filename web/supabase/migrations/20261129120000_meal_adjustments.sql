-- =============================================================================
-- 0032 — Fix a member's month meal count by hand (days left out of the daily sheet).
--   The manager types the right total (own meals, guest meals); what is stored is the difference
--   from the daily sheet, so days entered later keep adding on top. compute_period counts it,
--   so the meal rate, statements, holds and fines all follow. Rice is not touched.
-- =============================================================================

create table if not exists meal_adjustments (
  period_id   uuid not null references billing_periods(id) on delete cascade,
  member_id   uuid not null references members(id) on delete cascade,
  own_meals   numeric not null default 0,   -- added to the daily sheet's own meals
  guest_meals numeric not null default 0,   -- added to guest meals (in meals, ½ per guest per slot)
  updated_by  uuid references members(id),
  updated_at  timestamptz not null default now(),
  primary key (period_id, member_id)
);
alter table meal_adjustments enable row level security;
create policy meal_adjustments_read on meal_adjustments for select to authenticated using (current_member_id() is not null);

-- p_own_total / p_guest_total: the month's right totals; null leaves that one as it is
create or replace function set_meal_totals(p_period uuid, p_member uuid, p_own_total numeric, p_guest_total numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_days int; v_own numeric; v_guest numeric; v_cur meal_adjustments;
begin
  if not (is_top() or can_edit_period(p_period)) then raise exception 'not allowed' using errcode = '42501'; end if;
  select ends_on - starts_on + 1 into v_days from billing_periods where id = p_period;
  if p_own_total is not null and (p_own_total < 0 or p_own_total > v_days) then raise exception 'own out of range'; end if;
  if p_guest_total is not null and (p_guest_total < 0 or p_guest_total > 500) then raise exception 'guest out of range'; end if;
  select coalesce(sum(lunch + night), 0) into v_own from meal_entries where period_id = p_period and member_id = p_member;
  select coalesce(sum(count), 0) * (select slot_meal_value from mess_settings where id = 1) into v_guest
    from guest_meals where period_id = p_period and host_member_id = p_member;
  select * into v_cur from meal_adjustments where period_id = p_period and member_id = p_member;
  insert into meal_adjustments (period_id, member_id, own_meals, guest_meals, updated_by)
  values (p_period, p_member,
          coalesce(p_own_total - v_own, v_cur.own_meals, 0),
          coalesce(p_guest_total - v_guest, v_cur.guest_meals, 0),
          current_member_id())
  on conflict (period_id, member_id) do update
    set own_meals = excluded.own_meals, guest_meals = excluded.guest_meals,
        updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke execute on function set_meal_totals(uuid, uuid, numeric, numeric) from public, anon;
grant execute on function set_meal_totals(uuid, uuid, numeric, numeric) to authenticated;

-- compute_period counts the adjustments
do $$
declare src text;
begin
  src := pg_get_functiondef('compute_period'::regproc);
  src := replace(src,
    'meal  as (select me.member_id, sum(me.lunch + me.night) v from meal_entries me where me.period_id = p_period group by 1),',
    'meal  as (select x.member_id, sum(x.v) v from (
            select me.member_id, me.lunch + me.night v from meal_entries me where me.period_id = p_period
            union all select a.member_id, a.own_meals from meal_adjustments a where a.period_id = p_period) x group by 1),');
  src := replace(src,
    'guest as (select g.host_member_id member_id, sum(g.count) * (select slot_meal_value from s) v
          from guest_meals g where g.period_id = p_period group by 1),',
    'guest as (select x.member_id, sum(x.v) v from (
            select g.host_member_id member_id, g.count * (select slot_meal_value from s) v from guest_meals g where g.period_id = p_period
            union all select a.member_id, a.guest_meals from meal_adjustments a where a.period_id = p_period) x group by 1),');
  if (length(src) - length(replace(src, 'meal_adjustments', ''))) / length('meal_adjustments') < 2 then
    raise exception 'compute_period patch did not apply';
  end if;
  execute src;
end $$;
