-- =============================================================================
-- 0005 — বাজার: মাসের তালিকা, ট্র্যাশ (মুছুন → ফেরত আনুন / স্থায়ীভাবে মুছুন), Public তালিকা
-- =============================================================================

-- Trash: a deleted market day keeps its row until it is emptied from the trash.
alter table market_days
  add column deleted_at timestamptz,
  add column deleted_by uuid references members(id);
create index on market_days (period_id) where deleted_at is null;

-- Only trashed, not-yet-counted days can be deleted for good (money rows never are).
create policy market_days_delete on market_days for delete to authenticated
  using (can_edit_period(period_id) and deleted_at is not null and status in ('planned', 'cancelled', 'missed'));

-- Move a day to the trash / bring it back. Shoppers are parked as 'cancelled' (note='trash') meanwhile,
-- so duty lists, reminders and fine proposals ignore the day.
create or replace function trash_market_day(p_day uuid) returns void
language plpgsql set search_path = public as $$
begin
  update market_days set deleted_at = now(), deleted_by = current_member_id()
   where id = p_day and deleted_at is null and status in ('planned', 'cancelled', 'missed');
  if not found then raise exception 'শুধু বাকি, বাতিল বা মিস হওয়া বাজার মুছে ফেলা যায়'; end if;
  update market_shoppers set status = 'cancelled', note = 'trash'
   where market_day_id = p_day and status in ('assigned', 'missed');
end $$;

create or replace function restore_market_day(p_day uuid) returns void
language plpgsql set search_path = public as $$
begin
  update market_days set deleted_at = null, deleted_by = null where id = p_day and deleted_at is not null;
  if not found then raise exception 'ট্র্যাশে এই বাজার নেই'; end if;
  update market_shoppers set status = 'assigned', note = null where market_day_id = p_day and note = 'trash';
end $$;

-- Whole-month schedule: every p_every days from p_from, p_per_day shoppers per day.
-- Fair rotation: fewest market days this month first, then fewest last month (PRD 6.6), then list order.
-- Dates that already have a market day are skipped. Runs as the caller (RLS applies).
create or replace function generate_market_schedule(p_period uuid, p_from date, p_every int default 2, p_per_day int default 1)
returns int
language plpgsql set search_path = public as $$
declare
  v_p billing_periods;
  v_prev uuid;
  v_queue uuid[];
  v_pos int := 1;
  v_n int := 0;
  v_day uuid;
  d date;
  k int;
begin
  if p_every not between 1 and 7 or p_per_day not between 1 and 3 then raise exception 'অবৈধ মান'; end if;
  select * into v_p from billing_periods where id = p_period;
  if v_p.id is null then raise exception 'মাস পাওয়া যায়নি'; end if;
  select id into v_prev from billing_periods where starts_on < v_p.starts_on order by starts_on desc limit 1;

  select array_agg(id order by this_month, last_month, display_order) into v_queue
  from (
    select m.id, m.display_order,
      (select count(*) from market_shoppers s join market_days md on md.id = s.market_day_id
        where s.member_id = m.id and md.period_id = p_period and md.deleted_at is null
          and s.status not in ('reassigned', 'cancelled')) this_month,
      (select count(*) from market_shoppers s join market_days md on md.id = s.market_day_id
        where s.member_id = m.id and md.period_id = v_prev and md.deleted_at is null
          and s.status in ('assigned', 'done')) last_month
    from members m
    where m.member_type = 'boarder' and m.status = 'active' and m.joined_on <= v_p.ends_on
  ) q;
  if v_queue is null then return 0; end if;

  d := greatest(p_from, v_p.starts_on);
  while d <= v_p.ends_on loop
    if not exists (select 1 from market_days where period_id = p_period and market_date = d and deleted_at is null) then
      insert into market_days (period_id, market_date, created_by) values (p_period, d, current_member_id())
      returning id into v_day;
      for k in 1 .. least(p_per_day, array_length(v_queue, 1)) loop
        insert into market_shoppers (market_day_id, member_id) values (v_day, v_queue[v_pos]);
        v_pos := v_pos % array_length(v_queue, 1) + 1;
      end loop;
      v_n := v_n + 1;
    end if;
    d := d + p_every;
  end loop;
  return v_n;
end $$;

revoke execute on function trash_market_day(uuid), restore_market_day(uuid), generate_market_schedule(uuid, date, int, int) from public, anon;
grant execute on function trash_market_day(uuid), restore_market_day(uuid), generate_market_schedule(uuid, date, int, int) to authenticated;

-- Public: the market list for the homepage (like the toilet list)
create or replace function public_market_schedule()
returns table (market_date date, status market_status, shoppers text[])
language sql stable security definer set search_path = public as $$
  select md.market_date, md.status,
         array_agg(m.full_name order by m.display_order) filter (where ms.status in ('assigned', 'done', 'missed'))
  from market_days md
  left join market_shoppers ms on ms.market_day_id = md.id
  left join members m on m.id = ms.member_id
  where md.deleted_at is null and md.status <> 'cancelled'
    and md.market_date between current_date - 3 and current_date + 21
  group by md.id
  order by md.market_date
$$;
grant execute on function public_market_schedule() to anon, authenticated;

create or replace function public_today_market()
returns table (market_date date, status market_status, actual_amount numeric, shoppers text[])
language sql stable security definer set search_path = public as $$
  select md.market_date, md.status, md.actual_amount,
         array_agg(m.full_name) filter (where ms.status in ('assigned', 'done'))
  from market_days md
  left join market_shoppers ms on ms.market_day_id = md.id
  left join members m on m.id = ms.member_id
  where md.deleted_at is null and md.status <> 'cancelled'
    and md.market_date between current_date and current_date + 1
  group by md.id
  order by md.market_date
$$;
