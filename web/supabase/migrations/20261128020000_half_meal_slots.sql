-- =============================================================================
-- 0004 — একদিনে সর্বোচ্চ ১ মিল (user decision 2026-11-28)
--   দুপুর = ½ মিল, রাত + সকাল = ½ মিল। গেস্ট মিলও একই: প্রতি গেস্ট প্রতি বেলায় ½।
-- =============================================================================

alter table mess_settings
  add column slot_meal_value numeric(3,2) not null default 0.5 check (slot_meal_value > 0 and slot_meal_value <= 1);

-- Own meals are now stored in meal units: a slot is either 0 or ½.
alter table meal_entries drop constraint meal_entries_lunch_check, drop constraint meal_entries_night_check;
update meal_entries set lunch = case when lunch > 0 then 0.5 else 0 end,
                        night = case when night > 0 then 0.5 else 0 end;
alter table meal_entries
  add constraint meal_entries_lunch_check check (lunch in (0, 0.5)),
  add constraint meal_entries_night_check check (night in (0, 0.5));

-- Guest meals: `count` is the number of guests in that slot (whole numbers);
-- their meal value is count × slot_meal_value.
alter table guest_meals drop constraint guest_meals_count_check;
alter table guest_meals add constraint guest_meals_count_check check (count > 0 and count = trunc(count) and count <= 20);
create unique index guest_meals_day_slot_uq on guest_meals (host_member_id, meal_date, slot);

-- compute_period: guest meals in meal units
create or replace function compute_period(p_period uuid)
returns table (
  member_id uuid, full_name text,
  opening_balance numeric, deposits numeric,
  own_meals numeric, billable_meals numeric, guest_meals numeric,
  meal_rate numeric, meal_cost numeric, guest_cost numeric,
  extra_share numeric, fines numeric, room_rent numeric, other_charges numeric,
  adjustments numeric, total_cost numeric, closing_balance numeric,
  rice_opening numeric, rice_deposit numeric, rice_used numeric, rice_closing numeric,
  total_market numeric, total_meals numeric, total_extra numeric,
  member_count int, extra_per_member numeric, rice_per_count numeric
)
language sql stable security definer set search_path = public as $$
with p as (
  select * from billing_periods where id = p_period
),
s as (select * from mess_settings where id = 1),
prev as (
  select bp.id from billing_periods bp, p
  where bp.starts_on < p.starts_on
  order by bp.starts_on desc limit 1
),
roster as (
  select m.id, m.full_name,
         (m.joined_on <= p.starts_on and (m.left_on is null or m.left_on >= p.ends_on)) as full_month
  from members m, p
  where m.member_type = 'boarder'
    and m.joined_on <= p.ends_on
    and (m.left_on is null or m.left_on >= p.starts_on)
),
meal  as (select me.member_id, sum(me.lunch + me.night) v from meal_entries me where me.period_id = p_period group by 1),
guest as (select g.host_member_id member_id, sum(g.count) * (select slot_meal_value from s) v
          from guest_meals g where g.period_id = p_period group by 1),
rice  as (select r.member_id, sum(r.count) v from rice_entries r where r.period_id = p_period group by 1),
dep   as (select d.member_id, sum(d.amount) amt, sum(d.rice_pots) pots
          from deposits d where d.period_id = p_period and d.voided_at is null group by 1),
fin   as (select f.member_id, sum(f.amount) v from fines f where f.period_id = p_period and f.voided_at is null group by 1),
chg   as (select c.member_id,
                 coalesce(sum(c.amount) filter (where c.kind = 'room_rent'), 0) rent,
                 coalesce(sum(c.amount) filter (where c.kind <> 'room_rent'), 0) other
          from member_charges c where c.period_id = p_period and c.voided_at is null group by 1),
adj   as (select a.member_id, sum(a.amount) amt, sum(a.rice_pots) pots
          from balance_adjustments a where a.period_id = p_period and a.voided_at is null group by 1),
opening as (
  select r.id member_id,
         coalesce(ob.amount, st.closing_balance, 0) bal,
         coalesce(ob.rice_pots, st.rice_closing, 0) rice
  from roster r
  left join opening_balances ob on ob.period_id = p_period and ob.member_id = r.id
  left join member_statements st on st.member_id = r.id and st.is_current
                                and st.period_id = (select id from prev)
),
base as (
  select r.id, r.full_name,
         coalesce(meal.v, 0) own,
         case when r.full_month then greatest(coalesce(meal.v, 0), s.min_billable_meals)
              else coalesce(meal.v, 0) end billable,
         coalesce(guest.v, 0) guest,
         coalesce(rice.v, 0) rice_count
  from roster r cross join s
  left join meal  on meal.member_id  = r.id
  left join guest on guest.member_id = r.id
  left join rice  on rice.member_id  = r.id
),
tot as (
  select
    (select coalesce(sum(md.actual_amount), 0) from market_days md
      where md.period_id = p_period and md.status in ('done', 'approved')) market,
    sum(b.billable) + sum(b.guest) meals,
    sum(b.rice_count) rice_count,
    (select coalesce(sum(se.amount), 0) from shared_expenses se
      where se.period_id = p_period and se.voided_at is null) extra,
    count(*)::int members
  from base b
),
rates as (
  select t.*,
         case when t.meals > 0 then round(t.market / t.meals, 2) else 0 end rate,
         case when t.members > 0 then round(t.extra / t.members, 0) else 0 end extra_each,
         case when p.rice_used_pots > 0 and t.rice_count > 0
              then p.rice_used_pots / t.rice_count else 1 end rice_rate
  from tot t cross join p
),
calc as (
  select b.id, b.full_name, b.own, b.billable, b.guest,
         o.bal, o.rice,
         coalesce(dep.amt, 0) dep_amt, coalesce(dep.pots, 0) dep_pots,
         round(b.billable * x.rate, 0) meal_cost,
         round(b.guest * (x.rate + s.guest_meal_surcharge), 0) guest_cost,
         x.extra_each extra_share,
         coalesce(fin.v, 0) fine,
         coalesce(chg.rent, 0) rent,
         coalesce(chg.other, 0) other,
         coalesce(adj.amt, 0) adj_amt, coalesce(adj.pots, 0) adj_pots,
         round(b.rice_count * x.rice_rate, 2) rice_used,
         x.*
  from base b cross join rates x cross join s
  join opening o on o.member_id = b.id
  left join dep on dep.member_id = b.id
  left join fin on fin.member_id = b.id
  left join chg on chg.member_id = b.id
  left join adj on adj.member_id = b.id
)
select c.id, c.full_name,
       c.bal, c.dep_amt,
       c.own, c.billable, c.guest,
       c.rate, c.meal_cost, c.guest_cost,
       c.extra_share, c.fine, c.rent, c.other,
       c.adj_amt,
       c.meal_cost + c.guest_cost + c.extra_share + c.fine + c.rent + c.other,
       c.bal + c.dep_amt + c.adj_amt
         - (c.meal_cost + c.guest_cost + c.extra_share + c.fine + c.rent + c.other),
       c.rice, c.dep_pots, c.rice_used, c.rice + c.dep_pots + c.adj_pots - c.rice_used,
       c.market, c.meals, c.extra, c.members, c.extra_each, c.rice_rate
from calc c
order by c.full_name
$$;

-- Save one day of the meal register in one transaction: own slots + guests per slot.
-- p_rows: [{"member_id": uuid, "lunch": bool, "night": bool, "guest_lunch": int, "guest_night": int}]
-- Runs as the caller, so RLS (edit window, closed months) decides.
create or replace function save_meal_day(p_date date, p_rows jsonb)
returns int
language plpgsql set search_path = public as $$
declare v_period uuid; v_slot numeric; n int := 0; r jsonb;
begin
  select id into v_period from billing_periods where p_date between starts_on and ends_on;
  if v_period is null then raise exception 'এই তারিখের মাস খোলা হয়নি'; end if;
  select slot_meal_value into v_slot from mess_settings where id = 1;

  for r in select * from jsonb_array_elements(p_rows) loop
    insert into meal_entries (member_id, meal_date, period_id, lunch, night, updated_by, updated_at)
    values ((r->>'member_id')::uuid, p_date, v_period,
            case when (r->>'lunch')::boolean then v_slot else 0 end,
            case when (r->>'night')::boolean then v_slot else 0 end,
            current_member_id(), now())
    on conflict (member_id, meal_date) do update
      set lunch = excluded.lunch, night = excluded.night,
          updated_by = excluded.updated_by, updated_at = excluded.updated_at
      where meal_entries.lunch is distinct from excluded.lunch
         or meal_entries.night is distinct from excluded.night;

    delete from guest_meals where host_member_id = (r->>'member_id')::uuid and meal_date = p_date;
    insert into guest_meals (period_id, host_member_id, meal_date, slot, count, created_by)
    select v_period, (r->>'member_id')::uuid, p_date, x.slot, x.cnt, current_member_id()
    from (values ('lunch', coalesce((r->>'guest_lunch')::int, 0)),
                 ('night', coalesce((r->>'guest_night')::int, 0))) as x(slot, cnt)
    where x.cnt > 0;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function save_meal_day(date, jsonb) from public, anon;
grant execute on function save_meal_day(date, jsonb) to authenticated;

-- Homepage: "জন" = people eating, not meal units
create or replace function public_home_stats()
returns table (active_members bigint, total_rooms bigint, month_meals numeric, today_lunch numeric,
               today_night numeric, month_market numeric, current_meal_rate numeric)
language sql stable security definer set search_path = public as $$
  with cur as (select id from billing_periods where current_date between starts_on and ends_on),
  g as (select coalesce(sum(count) filter (where slot = 'lunch'), 0) gl,
               coalesce(sum(count) filter (where slot = 'night'), 0) gn
        from guest_meals where meal_date = current_date)
  select
    (select count(*) from members where status = 'active' and member_type = 'boarder'),
    (select count(*) from rooms where is_active),
    (select coalesce(sum(lunch + night), 0) from meal_entries where period_id = (select id from cur))
      + (select coalesce(sum(count), 0) * (select slot_meal_value from mess_settings where id = 1)
           from guest_meals where period_id = (select id from cur)),
    (select count(*) filter (where lunch > 0) from meal_entries where meal_date = current_date) + (select gl from g),
    (select count(*) filter (where night > 0) from meal_entries where meal_date = current_date) + (select gn from g),
    (select coalesce(sum(actual_amount), 0) from market_days
      where period_id = (select id from cur) and status in ('done', 'approved')),
    (select c.meal_rate from cur, compute_period(cur.id) c limit 1)
$$;
