-- =============================================================================
-- 0036 — Swaps and make-ups, round two.
--   * A request may name only a replacement (no own new date), or only a new date, or both.
--   * A make-up turn may fall on a date whose toilet already has someone (it is an extra turn).
--   * Toilet and market fines are imposed automatically already in November 2026; deposit fines
--     still start in December (November's deposits were not all in the app).
-- =============================================================================

alter table duty_makeup_requests alter column requested_date drop not null;
alter table duty_makeup_requests drop constraint if exists duty_makeup_has_something;
alter table duty_makeup_requests add constraint duty_makeup_has_something
  check (requested_date is not null or replacement_id is not null);

alter table cleaning_duties add column if not exists is_makeup boolean not null default false;
drop index if exists cleaning_duty_slot_uq;
create unique index cleaning_duty_slot_uq on cleaning_duties (duty_date, toilet_id)
  where status not in ('reassigned', 'cancelled') and not is_makeup;

create or replace function request_duty_makeup(p_kind text, p_duty uuid, p_date date, p_note text default null, p_replacement uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := current_member_id(); v_owner uuid; v_on date; v_status duty_status; v_id uuid;
begin
  if v_me is null then raise exception 'not a member' using errcode = '42501'; end if;
  if p_date is null and p_replacement is null then raise exception 'nothing asked'; end if;
  if p_date is not null and p_date < (now() at time zone 'Asia/Dhaka')::date then raise exception 'date in the past'; end if;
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
  insert into duty_makeup_requests (kind, duty_id, member_id, missed_on, requested_date, note, replacement_id)
  values (p_kind, p_duty, v_me, v_on, p_date, nullif(trim(p_note), ''), p_replacement)
  returning id into v_id;
  return v_id;
end $$;

create or replace function decide_duty_makeup(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r duty_makeup_requests; c cleaning_duties; s market_shoppers; v_day uuid; v_period uuid; v_code text;
        v_past boolean;
begin
  if not is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from duty_makeup_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'request not found'; end if;
  v_past := r.missed_on < (now() at time zone 'Asia/Dhaka')::date;

  if p_approve then
    if r.kind = 'cleaning' then
      select * into c from cleaning_duties where id = r.duty_id;
      update cleaning_duties set status = 'reassigned', note = trim(both ' ' from coalesce(note, '') || ' বদলি / নতুন তারিখ')
       where id = c.id;
      if r.replacement_id is not null then
        insert into cleaning_duties (duty_date, toilet_id, member_id, status, note, created_by, completed_at, done_on, approved_at, approved_by)
        values (c.duty_date, c.toilet_id, r.replacement_id, case when v_past then 'done' else 'assigned' end::duty_status,
                'বদলি হিসেবে', current_member_id(),
                case when v_past then now() end, case when v_past then c.duty_date end,
                case when v_past then now() end, case when v_past then current_member_id() end);
      end if;
      if r.requested_date is not null then
        insert into cleaning_duties (duty_date, toilet_id, member_id, status, note, created_by, is_makeup)
        values (r.requested_date, c.toilet_id, r.member_id, 'assigned', format('%s তারিখের বদলে', to_char(c.duty_date, 'DD/MM')), current_member_id(), true);
      end if;
      v_code := 'missed_cleaning';
    else
      select * into s from market_shoppers where id = r.duty_id;
      if r.requested_date is not null then
        select id into v_day from market_days where market_date = r.requested_date and deleted_at is null limit 1;
        if v_day is null then raise exception 'no market day'; end if;
      end if;
      update market_shoppers set status = 'reassigned', replaced_by_id = r.replacement_id,
             note = trim(both ' ' from coalesce(note, '') || ' বদলি / নতুন তারিখ')
       where id = s.id;
      if r.replacement_id is not null then
        insert into market_shoppers (market_day_id, member_id, status, note)
        values (s.market_day_id, r.replacement_id, case when v_past then 'done' else 'assigned' end::duty_status, 'বদলি হিসেবে')
        on conflict do nothing;
      end if;
      if v_day is not null then
        insert into market_shoppers (market_day_id, member_id, status, note)
        values (v_day, r.member_id, 'assigned', format('%s তারিখের বদলে', to_char(r.missed_on, 'DD/MM')))
        on conflict do nothing;
      end if;
      v_code := 'missed_market';
    end if;

    -- the fine for it goes when nothing else of that kind is still missed this month
    select id into v_period from billing_periods where r.missed_on between starts_on and ends_on;
    if v_period is not null and not exists (
         select 1 from cleaning_duties cd, billing_periods bp where bp.id = v_period and v_code = 'missed_cleaning' and cd.member_id = r.member_id
           and cd.duty_date between bp.starts_on and bp.ends_on
           and (cd.status = 'missed' or (cd.status = 'assigned' and cd.duty_date < (now() at time zone 'Asia/Dhaka')::date - 1)))
       and not exists (
         select 1 from market_shoppers ms join market_days md on md.id = ms.market_day_id
          where v_code = 'missed_market' and ms.member_id = r.member_id and md.period_id = v_period and ms.status = 'missed') then
      update fines set voided_at = now(), voided_by = current_member_id(), void_reason = 'বদলি / নতুন তারিখের আবেদন অনুমোদিত'
       where period_id = v_period and member_id = r.member_id and rule_code = v_code and voided_at is null;
    end if;
  end if;

  update duty_makeup_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = r.id;
end $$;

create or replace function auto_impose_deposit_fines() returns integer
language plpgsql security definer set search_path = public as $$
declare v_period uuid; v_start date; n int := 0;
begin
  if not (select auto_deposit_fines from mess_settings where id = 1) then return 0; end if;
  select id, starts_on into v_period, v_start from billing_periods
   where (now() at time zone 'Asia/Dhaka')::date between starts_on and ends_on and status = 'open';
  if v_period is null then return 0; end if;
  insert into fines (period_id, member_id, fine_date, reason, amount, imposed_by, rule_code, ref_date)
  select v_period, c.member_id, (now() at time zone 'Asia/Dhaka')::date, 'স্বয়ংক্রিয়: ' || c.reason_bn, c.amount, null, c.rule_code, c.ref_date
  from rule_fine_candidates(v_period) c
  where c.rule_code in ('missed_cleaning', 'missed_market') or v_start >= date '2026-12-01'
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function auto_impose_deposit_fines() from public, anon, authenticated;

select auto_impose_deposit_fines();
