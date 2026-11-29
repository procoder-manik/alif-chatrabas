-- =============================================================================
-- 0038 — Swap a turn with another member's turn: Hasinur can't do 5 Dec, picks Adil and one of
--   Adil's coming dates (8 Dec); on approval Adil gets 5 Dec and Hasinur 8 Dec. Market and toilet.
-- =============================================================================
alter table duty_makeup_requests add column if not exists swap_duty_id uuid;  -- the other member's turn

drop function if exists request_duty_makeup(text, uuid, date, text, uuid);
create or replace function request_duty_makeup(p_kind text, p_duty uuid, p_date date, p_note text default null,
                                               p_replacement uuid default null, p_swap uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := current_member_id(); v_owner uuid; v_on date; v_status duty_status; v_id uuid;
        v_sw_owner uuid; v_sw_on date; v_sw_status duty_status; v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if v_me is null then raise exception 'not a member' using errcode = '42501'; end if;
  if p_swap is not null then
    if p_kind = 'cleaning' then
      select member_id, duty_date, status into v_sw_owner, v_sw_on, v_sw_status from cleaning_duties where id = p_swap;
    else
      select s.member_id, d.market_date, s.status into v_sw_owner, v_sw_on, v_sw_status
        from market_shoppers s join market_days d on d.id = s.market_day_id where s.id = p_swap;
    end if;
    if v_sw_owner is null or v_sw_owner is distinct from p_replacement or v_sw_status <> 'assigned' or v_sw_on < v_today then
      raise exception 'bad swap';
    end if;
    p_date := v_sw_on;
  end if;
  if p_date is null and p_replacement is null then raise exception 'nothing asked'; end if;
  if p_date is not null and p_date < v_today then raise exception 'date in the past'; end if;
  if p_replacement is not null and (p_replacement = v_me or not exists (
       select 1 from members where id = p_replacement and status = 'active' and member_type = 'boarder')) then
    raise exception 'bad replacement';
  end if;
  if p_kind = 'cleaning' then
    select member_id, duty_date, status into v_owner, v_on, v_status from cleaning_duties where id = p_duty;
  elsif p_kind = 'market' then
    select s.member_id, d.market_date, s.status into v_owner, v_on, v_status
      from market_shoppers s join market_days d on d.id = s.market_day_id where s.id = p_duty;
  else raise exception 'bad kind';
  end if;
  if v_owner is distinct from v_me then raise exception 'not your duty' using errcode = '42501'; end if;
  if v_status not in ('assigned', 'missed') then raise exception 'not open'; end if;
  if p_date = v_on then raise exception 'same date'; end if;
  insert into duty_makeup_requests (kind, duty_id, member_id, missed_on, requested_date, note, replacement_id, swap_duty_id)
  values (p_kind, p_duty, v_me, v_on, p_date, nullif(trim(p_note), ''), p_replacement, p_swap)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function request_duty_makeup(text, uuid, date, text, uuid, uuid) from public, anon;
grant execute on function request_duty_makeup(text, uuid, date, text, uuid, uuid) to authenticated;

-- A swap is done here; everything else goes on to decide_duty_makeup as before.
create or replace function decide_duty_makeup_note(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r duty_makeup_requests; a_day uuid; b_day uuid;
begin
  select * into r from duty_makeup_requests where id = p_request and status = 'pending';
  if found and p_approve and r.swap_duty_id is not null then
    if not is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
    if r.kind = 'cleaning' then
      if not exists (select 1 from cleaning_duties where id = r.swap_duty_id and member_id = r.replacement_id and status = 'assigned') then
        raise exception 'swap gone';
      end if;
      update cleaning_duties set member_id = r.replacement_id,
             note = trim(both ' ' from coalesce(note, '') || format(' অদলবদল (%s)', to_char(r.requested_date, 'DD/MM')))
       where id = r.duty_id;
      update cleaning_duties set member_id = r.member_id,
             note = trim(both ' ' from coalesce(note, '') || format(' অদলবদল (%s)', to_char(r.missed_on, 'DD/MM')))
       where id = r.swap_duty_id;
    else
      select market_day_id into a_day from market_shoppers where id = r.duty_id;
      select market_day_id into b_day from market_shoppers where id = r.swap_duty_id and member_id = r.replacement_id and status = 'assigned';
      if b_day is null then raise exception 'swap gone'; end if;
      if exists (select 1 from market_shoppers where market_day_id = a_day and member_id = r.replacement_id and status not in ('reassigned', 'cancelled'))
         or exists (select 1 from market_shoppers where market_day_id = b_day and member_id = r.member_id and status not in ('reassigned', 'cancelled')) then
        raise exception 'swap clash';
      end if;
      update market_shoppers set member_id = r.replacement_id,
             note = trim(both ' ' from coalesce(note, '') || format(' অদলবদল (%s)', to_char(r.requested_date, 'DD/MM')))
       where id = r.duty_id;
      update market_shoppers set member_id = r.member_id,
             note = trim(both ' ' from coalesce(note, '') || format(' অদলবদল (%s)', to_char(r.missed_on, 'DD/MM')))
       where id = r.swap_duty_id;
    end if;
    update duty_makeup_requests set status = 'approved', decided_by = current_member_id(), decided_at = now(),
           decision_note = nullif(trim(p_note), '')
     where id = r.id;
    return;
  end if;
  perform decide_duty_makeup(p_request, p_approve);
  update duty_makeup_requests set decision_note = nullif(trim(p_note), '') where id = p_request;
end $$;

-- The coming turns members can swap with (dates only, everyone can see them).
create or replace function swappable_turns(p_kind text)
returns table(duty_id uuid, member_id uuid, on_date date)
language sql stable security definer set search_path = public as $$
  select cd.id, cd.member_id, cd.duty_date from cleaning_duties cd
   where p_kind = 'cleaning' and cd.status = 'assigned' and cd.duty_date >= (now() at time zone 'Asia/Dhaka')::date
  union all
  select s.id, s.member_id, d.market_date from market_shoppers s join market_days d on d.id = s.market_day_id
   where p_kind = 'market' and s.status = 'assigned' and d.status = 'planned' and d.deleted_at is null
     and d.market_date >= (now() at time zone 'Asia/Dhaka')::date
  order by 3
$$;
revoke execute on function swappable_turns(text) from public, anon;
grant execute on function swappable_turns(text) to authenticated;
