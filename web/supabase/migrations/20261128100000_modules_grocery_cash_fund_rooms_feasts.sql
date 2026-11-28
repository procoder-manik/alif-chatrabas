-- =============================================================================
-- 0012 — Remaining modules: grocery & weekly menu, cashbook handovers, development fund,
-- rooms, feasts, activity log. Tables existed since 0001; this widens who may write
-- (admin → admin or monitor, plus the role that owns the module) and adds the weekly menu.
-- =============================================================================

-- Grocery list: admin/monitor and this month's meal manager keep names, units and prices.
drop policy if exists grocery_items_admin on grocery_items;
create policy grocery_items_write on grocery_items for all to authenticated
  using (is_top() or is_meal_manager_now()) with check (is_top() or is_meal_manager_now());

-- Weekly menu: what is cooked on each weekday, lunch and night.
create table weekly_menu (
  weekday    smallint not null check (weekday between 0 and 6),   -- 0 = রবিবার … 6 = শনিবার
  slot       text not null check (slot in ('lunch', 'night')),
  dishes     text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references members(id),
  primary key (weekday, slot)
);
alter table weekly_menu enable row level security;
create policy weekly_menu_read on weekly_menu for select to authenticated using (current_member_id() is not null);
create policy weekly_menu_write on weekly_menu for all to authenticated
  using (is_top() or is_meal_manager_now()) with check (is_top() or is_meal_manager_now());

-- Cash handovers (manager to manager, or to the monitor): monitor may record/verify too.
drop policy if exists cash_handovers_admin on cash_handovers;
create policy cash_handovers_top on cash_handovers for all to authenticated using (is_top()) with check (is_top());
create policy cash_handovers_meal_mgr on cash_handovers for insert to authenticated
  with check (from_member_id = current_member_id() and is_meal_manager_now());

-- Development fund: admin, monitor and the development manager.
drop policy if exists dev_fund_txns_admin on dev_fund_txns;
create policy dev_fund_txns_top on dev_fund_txns for all to authenticated using (is_top()) with check (is_top());

-- Rooms and who lives where: admin/monitor.
drop policy if exists rooms_admin on rooms;
create policy rooms_top on rooms for all to authenticated using (is_top()) with check (is_top());
drop policy if exists room_assignments_admin on room_assignments;
create policy room_assignments_top on room_assignments for all to authenticated using (is_top()) with check (is_top());

-- Feasts: admin/monitor and this month's meal manager plan them.
drop policy if exists feasts_admin on feasts;
create policy feasts_write on feasts for all to authenticated
  using (is_top() or is_meal_manager_now()) with check (is_top() or is_meal_manager_now());
drop policy if exists feast_participants_admin on feast_participants;
create policy feast_participants_write on feast_participants for all to authenticated
  using (is_top() or is_meal_manager_now()) with check (is_top() or is_meal_manager_now());

-- Development fund balance and totals for everyone signed in.
create or replace function dev_fund_summary()
returns table (income numeric, spent numeric, balance numeric)
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount) filter (where kind in ('fee', 'contribution')), 0)
         + coalesce(sum(amount) filter (where kind = 'adjustment'), 0),
         coalesce(sum(amount) filter (where kind = 'expense'), 0),
         coalesce(sum(case when kind = 'expense' then -amount else amount end), 0)
  from dev_fund_txns
  where voided_at is null and current_member_id() is not null
$$;
revoke execute on function dev_fund_summary() from public, anon;
grant execute on function dev_fund_summary() to authenticated;

-- Development fee charged to new members (member_charges) also counts as fund income when paid in;
-- the fund ledger is kept separately by the development manager, so nothing is copied automatically.

-- Audit trail for the tables added since 0001.
do $$
declare t text;
begin
  foreach t in array array['rent_payments', 'mess_contacts', 'role_requests', 'member_link_requests', 'weekly_menu',
                           'rooms', 'feasts', 'feast_participants', 'grocery_items', 'notices', 'gallery_albums']
  loop
    if not exists (select 1 from information_schema.triggers where event_object_table = t and trigger_name = 'audit_' || t) then
      execute format('create trigger %I after insert or update or delete on %I for each row execute function audit_trigger()', 'audit_' || t, t);
    end if;
  end loop;
end $$;

-- Activity log for admin/monitor, with the actor's name.
create or replace function activity_log(p_table text default null, p_limit int default 80, p_before bigint default null)
returns table (id bigint, occurred_at timestamptz, actor text, table_name text, row_id text, action text,
               old_data jsonb, new_data jsonb, reason text)
language sql stable security definer set search_path = public as $$
  select a.id, a.occurred_at, coalesce(m.full_name, 'সিস্টেম'), a.table_name, a.row_id, a.action, a.old_data, a.new_data, a.reason
  from audit_log a left join members m on m.id = a.actor_member
  where is_top()
    and (p_table is null or a.table_name = p_table)
    and (p_before is null or a.id < p_before)
  order by a.id desc
  limit least(coalesce(p_limit, 80), 200)
$$;
revoke execute on function activity_log(text, int, bigint) from public, anon;
grant execute on function activity_log(text, int, bigint) to authenticated;
