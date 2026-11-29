-- =============================================================================
-- 0026 — Members report their own duties; managers approve; daily reminders.
--   Market: a shopper finishing a day → 'done' (waiting); only 'approved' days count in
--   the month. Days that managers finish are approved at once. Existing 'done' days are
--   approved here so nobody's balance changes.
--   Toilet: the member reports the date and toilet; a manager approves (or sends it back).
--   Reminders: the evening before, an e-mail to tomorrow's shoppers and cleaners.
-- =============================================================================

-- ---------- market: count approved days only
update market_days set status = 'approved', approved_at = coalesce(approved_at, completed_at, now())
 where status = 'done' and deleted_at is null;

do $$
declare d text := pg_get_functiondef('public.compute_period(uuid)'::regprocedure);
begin
  if position('md.status in (''done'', ''approved'')' in d) = 0 then raise exception 'compute_period text not as expected'; end if;
  d := replace(d, 'md.status in (''done'', ''approved'')', 'md.status = ''approved''');
  execute d;
end $$;

-- A manager finishing a market day approves it in the same step.
create or replace function complete_market_day(p_day uuid, p_actual numeric, p_receipts text[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare v_mgr boolean := can_edit_period((select period_id from market_days where id = p_day));
begin
  if not exists (select 1 from market_shoppers
                 where market_day_id = p_day and member_id = current_member_id() and status = 'assigned')
     and not v_mgr then
    raise exception 'not allowed';
  end if;
  if p_actual is null or p_actual <= 0 then raise exception 'amount required'; end if;
  update market_days
     set actual_amount = p_actual, completed_at = now(),
         status = case when v_mgr then 'approved'::market_status else 'done'::market_status end,
         approved_by = case when v_mgr then current_member_id() end,
         approved_at = case when v_mgr then now() end,
         receipt_paths = receipt_paths || coalesce(p_receipts, '{}')
   where id = p_day and status in ('planned', 'missed')
     and (select status from billing_periods where id = period_id) <> 'closed';
  if not found then raise exception 'market day is not open for completion'; end if;
  update market_shoppers set status = 'done' where market_day_id = p_day and status = 'assigned';
end $$;

-- Send a reported market back to the shopper (wrong amount etc.).
create or replace function reject_market_day(p_day uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_edit_period((select period_id from market_days where id = p_day)) then raise exception 'not allowed'; end if;
  update market_days set status = 'planned', completed_at = null,
         note = trim(both ' ' from coalesce(note, '') || case when p_reason is not null then ' — ফেরত: ' || p_reason else '' end)
   where id = p_day and status = 'done';
  if not found then raise exception 'not waiting for approval'; end if;
  update market_shoppers set status = 'assigned' where market_day_id = p_day and status = 'done';
end $$;
revoke execute on function reject_market_day(uuid, text) from public, anon;
grant execute on function reject_market_day(uuid, text) to authenticated;

-- ---------- toilet: member reports, manager approves
alter table cleaning_duties
  add column if not exists done_on     date,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references members(id);
update cleaning_duties set done_on = coalesce(done_on, (completed_at at time zone 'Asia/Dhaka')::date, duty_date),
                           approved_at = coalesce(approved_at, completed_at, now())
 where status = 'done';
create index if not exists cleaning_duties_waiting_idx on cleaning_duties (duty_date) where status = 'done' and approved_at is null;

create or replace function report_cleaning_done(p_duty uuid, p_done_on date default null, p_toilet smallint default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_staff boolean := is_staff(); v_day date := coalesce(p_done_on, (now() at time zone 'Asia/Dhaka')::date);
begin
  if v_day > (now() at time zone 'Asia/Dhaka')::date then raise exception 'future date'; end if;
  if p_toilet is not null and not exists (select 1 from toilets where id = p_toilet) then raise exception 'no such toilet'; end if;
  update cleaning_duties
     set status = 'done', completed_at = now(), completed_by = current_member_id(), done_on = v_day,
         toilet_id = coalesce(p_toilet, toilet_id),
         approved_at = case when v_staff then now() end,
         approved_by = case when v_staff then current_member_id() end
   where id = p_duty and status in ('assigned', 'missed')
     and (member_id = current_member_id() or v_staff);
  if not found then raise exception 'not allowed'; end if;
end $$;
revoke execute on function report_cleaning_done(uuid, date, smallint) from public, anon;
grant execute on function report_cleaning_done(uuid, date, smallint) to authenticated;

-- the old one-click version keeps working (today, same toilet)
create or replace function mark_cleaning_done(p_duty uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform report_cleaning_done(p_duty, null, null);
end $$;

create or replace function decide_cleaning(p_duty uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'not allowed'; end if;
  if p_approve then
    update cleaning_duties set approved_at = now(), approved_by = current_member_id()
     where id = p_duty and status = 'done' and approved_at is null;
  else
    update cleaning_duties set status = 'assigned', completed_at = null, completed_by = null, done_on = null
     where id = p_duty and status = 'done' and approved_at is null;
  end if;
  if not found then raise exception 'not waiting for approval'; end if;
end $$;
revoke execute on function decide_cleaning(uuid, boolean) from public, anon;
grant execute on function decide_cleaning(uuid, boolean) to authenticated;

-- ---------- reminders: the evening before (e-mail; the bell shows them in the app)
create or replace function queue_email(p_member uuid, p_kind text, p_ref text, p_subject text, p_body text,
                                       p_button text default 'আমার হিসাব দেখুন', p_path text default '/dashboard/me') returns void
language plpgsql security definer set search_path = public as $$
declare v_to text := member_email(p_member); v_name text;
begin
  if v_to is null then return; end if;
  select replace(replace(full_name, '<', ''), '>', '') into v_name from members where id = p_member;
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (p_member, v_to, p_kind, p_ref, p_subject,
    email_html(
      case p_kind when 'fine' then 'জরিমানার নোটিশ' when 'due' then 'মাসের হিসাব ও বকেয়া'
                  when 'welcome' then 'সদস্যপদ অনুমোদিত' when 'join_request' then 'সদস্যপদের অনুরোধ'
                  when 'market_soon' then 'বাজারের দায়িত্ব' when 'cleaning_soon' then 'টয়লেট পরিষ্কারের দায়িত্ব'
                  else 'নোটিশ' end,
      '<p style="margin:0 0 14px">প্রিয় <b>' || coalesce(v_name, 'সদস্য') || '</b>,</p>' || p_body,
      p_button, p_path))
  on conflict (kind, member_id, ref) do nothing;
end $$;
revoke execute on function queue_email(uuid, text, text, text, text, text, text) from public, anon, authenticated;

create or replace function queue_duty_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare v_tomorrow date := (now() at time zone 'Asia/Dhaka')::date + 1; r record; n int := 0;
begin
  if session_user not in ('postgres', 'supabase_admin') and not is_top() then raise exception 'not allowed'; end if;
  for r in
    select ms.member_id, md.id day_id,
           (select string_agg(m2.full_name, ', ') from market_shoppers s2 join members m2 on m2.id = s2.member_id
             where s2.market_day_id = md.id and s2.member_id <> ms.member_id and s2.status = 'assigned') others
    from market_days md join market_shoppers ms on ms.market_day_id = md.id
    where md.market_date = v_tomorrow and md.status = 'planned' and md.deleted_at is null and ms.status = 'assigned'
  loop
    perform queue_email(r.member_id, 'market_soon', r.day_id::text,
      'আগামীকাল আপনার বাজার — আলিফ ছাত্রাবাস',
      'আগামীকাল (<b>' || to_char(v_tomorrow, 'DD-MM-YYYY') || '</b>) বাজারের দায়িত্ব আপনার'
      || case when r.others is not null then ', সঙ্গে <b>' || r.others || '</b>' else '' end || '।'
      || '<br><br>কী কিনতে হবে তা বাজার শিটে দেওয়া আছে। বাজার শেষে আইটেম ও টাকা লিখে ‘সম্পন্ন’ করুন — ম্যানেজার অনুমোদন দিলে হিসাবে যোগ হবে।',
      'বাজারের তালিকা দেখুন', '/dashboard/market/' || r.day_id);
    n := n + 1;
  end loop;
  for r in
    select c.id, c.member_id, t.code from cleaning_duties c join toilets t on t.id = c.toilet_id
    where c.duty_date = v_tomorrow and c.status = 'assigned'
  loop
    perform queue_email(r.member_id, 'cleaning_soon', r.id::text,
      'আগামীকাল আপনার টয়লেট পরিষ্কার — আলিফ ছাত্রাবাস',
      'আগামীকাল (<b>' || to_char(v_tomorrow, 'DD-MM-YYYY') || '</b>) টয়লেট <b>' || substr(r.code, 3) || '</b> পরিষ্কারের দায়িত্ব আপনার।'
      || '<br><br>পরিষ্কার করে ‘আমার হিসাব’ পাতা থেকে ‘সম্পন্ন করেছি’ চাপুন।',
      'আমার দায়িত্ব দেখুন', '/dashboard/me');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function queue_duty_reminders() from public, anon, authenticated;

select cron.schedule('alif-duty-reminders', '0 13 * * *', 'select public.queue_duty_reminders()'); -- 19:00 Dhaka

-- The toilet actually cleaned is kept apart (the schedule's toilet/date slot stays unique).
alter table cleaning_duties add column if not exists cleaned_toilet_id smallint references toilets(id);

create or replace function report_cleaning_done(p_duty uuid, p_done_on date default null, p_toilet smallint default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_staff boolean := is_staff(); v_day date := coalesce(p_done_on, (now() at time zone 'Asia/Dhaka')::date);
begin
  if v_day > (now() at time zone 'Asia/Dhaka')::date then raise exception 'future date'; end if;
  if p_toilet is not null and not exists (select 1 from toilets where id = p_toilet) then raise exception 'no such toilet'; end if;
  update cleaning_duties
     set status = 'done', completed_at = now(), completed_by = current_member_id(), done_on = v_day,
         cleaned_toilet_id = case when p_toilet is distinct from toilet_id then p_toilet end,
         approved_at = case when v_staff then now() end,
         approved_by = case when v_staff then current_member_id() end
   where id = p_duty and status in ('assigned', 'missed')
     and (member_id = current_member_id() or v_staff);
  if not found then raise exception 'not allowed'; end if;
end $$;

create or replace function decide_cleaning(p_duty uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'not allowed'; end if;
  if p_approve then
    update cleaning_duties set approved_at = now(), approved_by = current_member_id()
     where id = p_duty and status = 'done' and approved_at is null;
  else
    update cleaning_duties set status = 'assigned', completed_at = null, completed_by = null, done_on = null, cleaned_toilet_id = null
     where id = p_duty and status = 'done' and approved_at is null;
  end if;
  if not found then raise exception 'not waiting for approval'; end if;
end $$;
