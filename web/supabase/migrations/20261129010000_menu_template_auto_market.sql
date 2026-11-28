-- =============================================================================
-- 0021 — Menu template that fills every market list by itself.
--   day_no 0 = every day (salt, chilli, oil …), 1–7 = the 7 days of the weekly plan,
--   8 = the fixed-meal day (the 14th: beef). Each week the 7 days are rotated by a
--   random-looking offset, so lunch still alternates meat / fish.
--   A market day covers its own date up to the day before the next market day.
--   The shopper sees the planned list on the market sheet and fills in what was bought.
-- =============================================================================

alter table market_items add column if not exists planned_amount numeric(10,2) check (planned_amount >= 0);
alter table mess_settings add column if not exists fixed_meal_day smallint not null default 14 check (fixed_meal_day between 1 and 28);

create table if not exists menu_template_items (
  id              serial primary key,
  day_no          smallint not null check (day_no between 0 and 8),
  slot            text not null check (slot in ('daily', 'breakfast', 'lunch', 'night')),
  grocery_item_id int not null references grocery_items(id),
  qty             numeric(10,2) check (qty > 0),
  unit            text,
  amount          numeric(10,2) not null default 0 check (amount >= 0),
  sort_order      int not null default 0
);
create index if not exists menu_template_items_day_idx on menu_template_items (day_no);
create index if not exists menu_template_items_item_idx on menu_template_items (grocery_item_id);
alter table menu_template_items enable row level security;
create policy menu_tpl_read on menu_template_items for select to authenticated using (current_member_id() is not null);
create policy menu_tpl_write on menu_template_items for all to authenticated
  using (is_top() or is_meal_manager_now()) with check (is_top() or is_meal_manager_now());
create trigger audit_menu_template_items after insert or update or delete on menu_template_items
  for each row execute function audit_trigger();

-- Which template day a date uses.
create or replace function menu_day_for(p_date date) returns smallint
language sql stable security definer set search_path = public as $$
  select case
    when extract(day from p_date) = (select fixed_meal_day from mess_settings where id = 1) then 8
    else (((p_date - date '2026-01-03')                                         -- days since a Saturday
           + abs(hashtext('alif-week-' || ((p_date - date '2026-01-03') / 7))) -- weekly rotation
          ) % 7 + 1)::smallint
  end
$$;

-- The planned items for one date (every-day items + that day's dishes).
create or replace function menu_for_date(p_date date)
returns table (slot text, grocery_item_id int, name text, qty numeric, unit text, amount numeric, day_no smallint)
language sql stable security definer set search_path = public as $$
  select t.slot, t.grocery_item_id, g.name_bn, t.qty, coalesce(t.unit, g.unit), t.amount, t.day_no
  from menu_template_items t join grocery_items g on g.id = t.grocery_item_id
  where t.day_no in (0, menu_day_for(p_date)) and current_member_id() is not null
  order by case t.slot when 'breakfast' then 1 when 'lunch' then 2 when 'night' then 3 else 4 end, t.sort_order, t.id
$$;
grant execute on function menu_for_date(date) to authenticated;

-- Dates one market day buys for.
create or replace function market_day_span(p_day uuid) returns table (d date)
language sql stable security definer set search_path = public as $$
  with md as (select m.market_date, m.period_id from market_days m where m.id = p_day),
  nxt as (
    select min(m2.market_date) as n from market_days m2, md
    where m2.period_id = md.period_id and m2.market_date > md.market_date
      and m2.deleted_at is null and m2.status <> 'cancelled'
  ),
  last as (
    select least(coalesce((select n from nxt) - 1, bp.ends_on), bp.ends_on, md.market_date + 3) as e
    from md join billing_periods bp on bp.id = md.period_id
  )
  select generate_series(md.market_date, (select e from last), interval '1 day')::date from md
$$;
grant execute on function market_day_span(uuid) to authenticated;

-- Put the planned list on one market day (only while nothing has been bought on it yet).
create or replace function fill_market_from_menu(p_day uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_status market_status; v_deleted timestamptz; n int;
begin
  if not (is_top() or is_meal_manager_now() or has_role('online_manager')) then raise exception 'not allowed'; end if;
  select status, deleted_at into v_status, v_deleted from market_days where id = p_day;
  if v_status is distinct from 'planned' or v_deleted is not null then return 0; end if;
  if exists (select 1 from market_items where market_day_id = p_day and (qty is not null or amount is not null)) then return 0; end if;
  delete from market_items where market_day_id = p_day;
  insert into market_items (market_day_id, grocery_item_id, planned_qty, unit, planned_amount)
  select p_day, t.grocery_item_id, sum(t.qty), max(coalesce(t.unit, g.unit)), sum(t.amount)
  from market_day_span(p_day) s
  join menu_template_items t on t.day_no in (0, menu_day_for(s.d))
  join grocery_items g on g.id = t.grocery_item_id
  group by t.grocery_item_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function fill_market_from_menu(uuid) from public, anon;
grant execute on function fill_market_from_menu(uuid) to authenticated;

-- Every untouched planned market day of a month (after making the schedule or changing the menu).
create or replace function fill_period_markets(p_period uuid) returns int
language plpgsql security definer set search_path = public as $$
declare r record; total int := 0;
begin
  if not (is_top() or is_meal_manager_now() or has_role('online_manager')) then raise exception 'not allowed'; end if;
  for r in select id from market_days where period_id = p_period and status = 'planned' and deleted_at is null order by market_date loop
    total := total + (case when fill_market_from_menu(r.id) > 0 then 1 else 0 end);
  end loop;
  return total;
end $$;
revoke execute on function fill_period_markets(uuid) from public, anon;
grant execute on function fill_period_markets(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Starting menu (winter). Everything here can be changed on the "গ্রোসারি ও মেনু" page.
-- Lunch: meat / fish alternate (4 meat, 3 fish). Night: meat lunch → fish or egg,
-- fish lunch → meat. Egg once a week. 2 vegetables at lunch, 1 at night, no repeats
-- on neighbouring days; potato every day; breakfast is chickpeas or lentils.
-- ---------------------------------------------------------------------------
insert into grocery_items (name_bn, unit, sort_order)
select v.n, v.u, 100 + v.o from (values ('মুলা', 'কেজি', 1), ('মটরশুটি', 'কেজি', 2)) v(n, u, o)
where not exists (select 1 from grocery_items g where g.name_bn = v.n);

do $$
declare
  seed constant jsonb := '[
    [0,"daily","লবণ",null,null,10],[0,"daily","মরিচ",null,null,15],[0,"daily","আদা",null,null,10],
    [0,"daily","রসুন",null,null,10],[0,"daily","মসলা",null,null,10],[0,"daily","তেল",null,null,80],
    [0,"daily","পেঁয়াজ",1,"কেজি",60],[0,"daily","আলু",2,"কেজি",60],

    [1,"breakfast","ছোলা বুট",0.5,"কেজি",60],
    [1,"lunch","মুরগী",3,"কেজি",600],[1,"lunch","ফুলকপি",2,"পিস",80],[1,"lunch","শিম",1,"কেজি",60],
    [1,"night","মাছ",2,"কেজি",500],[1,"night","লাউ",1,"পিস",60],

    [2,"breakfast","মশুর ডাল",0.5,"কেজি",70],
    [2,"lunch","মাছ",2.5,"কেজি",600],[2,"lunch","বাধাকপি",2,"পিস",70],[2,"lunch","টমেটো",1,"কেজি",60],
    [2,"night","মুরগী",2.5,"কেজি",500],[2,"night","পেঁপে",1,"পিস",50],

    [3,"breakfast","ছোলা বুট",0.5,"কেজি",60],
    [3,"lunch","মুরগী",3,"কেজি",600],[3,"lunch","বেগুন",1,"কেজি",60],[3,"lunch","মুলা",1,"কেজি",40],
    [3,"night","ডিম",18,"পিস",230],[3,"night","শাক",3,"আঁটি",45],

    [4,"breakfast","মশুর ডাল",0.5,"কেজি",70],
    [4,"lunch","মাছ",2.5,"কেজি",600],[4,"lunch","শিম",1,"কেজি",60],[4,"lunch","কাঁচা কলা",4,"পিস",40],
    [4,"night","মুরগী",2.5,"কেজি",500],[4,"night","ফুলকপি",2,"পিস",80],

    [5,"breakfast","ছোলা বুট",0.5,"কেজি",60],
    [5,"lunch","মুরগী",3,"কেজি",600],[5,"lunch","লাউ",1,"পিস",60],[5,"lunch","টমেটো",1,"কেজি",60],
    [5,"night","মাছ",2,"কেজি",500],[5,"night","বাধাকপি",2,"পিস",70],

    [6,"breakfast","মশুর ডাল",0.5,"কেজি",70],
    [6,"lunch","মাছ",2.5,"কেজি",600],[6,"lunch","পেঁপে",1,"পিস",50],[6,"lunch","মটরশুটি",0.5,"কেজি",60],
    [6,"night","মুরগী",2.5,"কেজি",500],[6,"night","গাজর",0.5,"কেজি",40],

    [7,"breakfast","ছোলা বুট",0.5,"কেজি",60],
    [7,"lunch","মুরগী",3,"কেজি",600],[7,"lunch","শাক",3,"আঁটি",45],[7,"lunch","বেগুন",1,"কেজি",60],
    [7,"night","মাছ",2,"কেজি",500],[7,"night","শিম",1,"কেজি",60],

    [8,"lunch","গরু/খাসি",3,"কেজি",2100],[8,"lunch","পোলার চাল",2,"কেজি",260],
    [8,"lunch","কিসমিস",null,null,50],[8,"lunch","বাদাম",null,null,60],
    [8,"night","মশুর ডাল",0.5,"কেজি",70],[8,"night","বাধাকপি",2,"পিস",70]
  ]';
  r jsonb; i int := 0;
begin
  if exists (select 1 from menu_template_items) then return; end if;
  for r in select * from jsonb_array_elements(seed) loop
    i := i + 1;
    insert into menu_template_items (day_no, slot, grocery_item_id, qty, unit, amount, sort_order)
    select (r->>0)::smallint, r->>1, g.id, (r->>3)::numeric, r->>4, (r->>5)::numeric, i
    from grocery_items g where g.name_bn = r->>2;
    if not found then raise exception 'grocery item missing: %', r->>2; end if;
  end loop;
end $$;
