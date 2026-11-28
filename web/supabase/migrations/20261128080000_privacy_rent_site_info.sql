-- =============================================================================
-- 0010 — Member list only for verified members, meal manager can approve sign-ups,
-- room rent ledger (monitor), editable contact info + logo.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Privacy: visitors see no member list; only the monitor and online manager.
-- ---------------------------------------------------------------------------
create or replace function public_member_cards()
returns table (id uuid, full_name text, full_name_bn text, member_type member_type, status member_status,
               photo_path text, education text, institution text, bio text, socials jsonb, display_order int,
               joined_on date, left_on date, phone text, whatsapp text, email text, blood_group text, home_address text,
               current_roles text[], is_current_meal_manager boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, m.full_name_bn, m.member_type, m.status, m.photo_path,
         m.education, m.institution, m.bio, m.socials, m.display_order, m.joined_on, m.left_on,
         case when m.show_contact_public then m.phone end,
         case when m.show_contact_public then m.whatsapp end,
         case when m.show_contact_public then m.email end,
         case when m.show_contact_public then m.blood_group end,
         case when m.show_contact_public then m.home_address end,
         (select array_agg(ra.role order by ra.role) from role_assignments ra
           where ra.member_id = m.id and ra.role <> 'admin'
             and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)),
         exists (select 1 from billing_periods bp where bp.meal_manager_id = m.id
                 and current_date between bp.starts_on and bp.ends_on)
  from members m
  where current_member_id() is not null
  order by m.display_order
$$;
revoke execute on function public_member_cards() from public, anon;
grant execute on function public_member_cards() to authenticated;

create or replace function public_manager_history()
returns table(role text, member_id uuid, full_name text, photo_path text, starts_on date, ends_on date, is_current boolean)
language sql stable security definer set search_path = public as $$
  select ra.role, ra.member_id, m.full_name, m.photo_path, ra.starts_on, ra.ends_on,
         (ra.ends_on is null or ra.ends_on >= current_date)
  from role_assignments ra join members m on m.id = ra.member_id
  where ra.role <> 'admin'
    and (current_member_id() is not null or ra.role in ('monitor', 'online_manager'))
  union all
  select 'meal_manager', bp.meal_manager_id, m.full_name, m.photo_path, bp.starts_on, bp.ends_on,
         current_date between bp.starts_on and bp.ends_on
  from billing_periods bp join members m on m.id = bp.meal_manager_id
  where current_member_id() is not null
  order by 7 desc, 5 desc
$$;

-- ---------------------------------------------------------------------------
-- 2. Sign-up approval: admin, monitor or this month's meal manager.
-- ---------------------------------------------------------------------------
create or replace function can_approve_members() returns boolean
language sql stable set search_path = public as $$ select is_top() or is_meal_manager_now() $$;

create or replace function decide_member_link(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare r member_link_requests;
begin
  if not can_approve_members() then raise exception 'only admin'; end if;
  select * into r from member_link_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    update members set user_id = r.user_id, email = coalesce(email, r.email), updated_at = now()
     where id = r.member_id and user_id is null;
    if not found then raise exception 'profile already linked'; end if;
    if r.requested_role is not null then
      insert into role_requests (member_id, role, note) values (r.member_id, r.requested_role, 'নিবন্ধনের সময় চাওয়া')
      on conflict (member_id, role) where status = 'pending' do nothing;
    end if;
  end if;
  update member_link_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = p_request;
end $$;

drop policy if exists link_req_own_read on member_link_requests;
create policy link_req_own_read on member_link_requests for select to authenticated using (user_id = auth.uid() or can_approve_members());

-- ---------------------------------------------------------------------------
-- 3. Contact info and logo, edited by admin/monitor; shown on the website.
--    contact_numbers: [{"label": "মেস মনিটর", "number": "01…", "whatsapp": true, "public": false}, …]
-- ---------------------------------------------------------------------------
alter table mess_settings
  add column location_text text,
  add column contact_numbers jsonb not null default '[]',
  add column logo_path text;

create function public_site_info()
returns table (name_bn text, address_bn text, location_text text, map_url text, logo_path text, numbers jsonb)
language sql stable security definer set search_path = public as $$
  select s.name_bn, s.address_bn, s.location_text, s.map_url, s.logo_path,
         coalesce((select jsonb_agg(n) from jsonb_array_elements(s.contact_numbers) n
                   where coalesce((n->>'public')::boolean, false) or current_member_id() is not null), '[]')
  from mess_settings s where s.id = 1
$$;
grant execute on function public_site_info() to anon, authenticated;

create function update_site_info(p_address text, p_location text, p_map_url text, p_numbers jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_map_url is not null and p_map_url !~ '^https?://' then raise exception 'bad map url'; end if;
  if jsonb_typeof(coalesce(p_numbers, '[]')) <> 'array' then raise exception 'bad numbers'; end if;
  update mess_settings set address_bn = coalesce(p_address, address_bn), location_text = p_location, map_url = p_map_url,
         contact_numbers = coalesce(p_numbers, '[]'), updated_at = now()
   where id = 1;
end $$;

create function set_site_logo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_path is not null and p_path !~ '^site/' then raise exception 'wrong folder'; end if;
  update mess_settings set logo_path = p_path, updated_at = now() where id = 1;
end $$;
revoke execute on function update_site_info(text, text, text, jsonb), set_site_logo(text) from public, anon;
grant execute on function update_site_info(text, text, text, jsonb), set_site_logo(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Room rent ledger (kept by the mess monitor, separate from the meal account).
--    rent_mode: 'advance' pays the current month by the due day; 'month_end' pays
--    the previous month by the due day. Everyone's due day is the 10th by default.
-- ---------------------------------------------------------------------------
alter table members
  add column rent_amount numeric check (rent_amount >= 0),
  add column rent_mode text not null default 'month_end' check (rent_mode in ('advance', 'month_end'));

alter table mess_settings
  add column rent_due_day smallint not null default 10 check (rent_due_day between 1 and 28),
  add column fine_late_rent numeric not null default 50,
  add column rent_fine_auto boolean not null default false,
  add column rent_tracking_from date not null default date_trunc('month', current_date)::date;

create table rent_payments (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references members(id) on delete cascade,
  year        smallint not null,
  month       smallint not null check (month between 1 and 12),
  amount      numeric not null check (amount > 0),
  paid_on     date not null default current_date,
  note        text,
  recorded_by uuid references members(id),
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   uuid references members(id),
  void_reason text
);
create index rent_payments_member_month on rent_payments (member_id, year, month) where voided_at is null;
alter table rent_payments enable row level security;
create policy rent_read on rent_payments for select to authenticated using (member_id = current_member_id() or is_top());

-- Each active boarder's rent for the current cycle, plus older unpaid months (no access filter: internal).
create or replace function rent_status_all(p_today date default current_date)
returns table (member_id uuid, full_name text, photo_path text, rent_amount numeric, rent_mode text,
               due_year int, due_month int, due_on date, paid numeric, is_paid boolean, late boolean, fined boolean,
               arrears_months int, arrears_amount numeric)
language sql stable security definer set search_path = public as $$
  with s as (select * from mess_settings where id = 1),
  cur as (select date_trunc('month', p_today)::date m),
  base as (
    select m.id, m.full_name, m.photo_path, m.rent_amount, m.rent_mode, m.joined_on,
           case when m.rent_mode = 'advance' then cur.m else (cur.m - interval '1 month')::date end cycle,
           make_date(extract(year from cur.m)::int, extract(month from cur.m)::int, s.rent_due_day) due_on
    from members m cross join cur cross join s
    where m.member_type = 'boarder' and m.status = 'active' and coalesce(m.rent_amount, 0) > 0
  ),
  paid as (
    select rp.member_id, make_date(rp.year, rp.month, 1) mon, sum(rp.amount) amt
    from rent_payments rp where rp.voided_at is null group by 1, 2
  ),
  arrears as (
    select b.id, count(*)::int n, sum(b.rent_amount - coalesce(p.amt, 0)) amt
    from base b cross join s
    cross join lateral generate_series(greatest(s.rent_tracking_from, date_trunc('month', b.joined_on)::date),
                                       (b.cycle - interval '1 month')::date, interval '1 month') g(mon)
    left join paid p on p.member_id = b.id and p.mon = g.mon::date
    where coalesce(p.amt, 0) < b.rent_amount
    group by b.id
  )
  select b.id, b.full_name, b.photo_path, b.rent_amount, b.rent_mode,
         extract(year from b.cycle)::int, extract(month from b.cycle)::int, b.due_on,
         -- months before rent_tracking_from are not tracked (treated as settled)
         coalesce(p.amt, 0), coalesce(p.amt, 0) >= b.rent_amount or b.cycle < (select rent_tracking_from from s),
         coalesce(p.amt, 0) < b.rent_amount and b.cycle >= (select rent_tracking_from from s) and p_today > b.due_on,
         exists (select 1 from fines f where f.member_id = b.id and f.rule_code = 'late_rent' and f.ref_date = b.due_on),
         coalesce(a.n, 0), coalesce(a.amt, 0)
  from base b
  left join paid p on p.member_id = b.id and p.mon = b.cycle
  left join arrears a on a.id = b.id
  order by (coalesce(p.amt, 0) >= b.rent_amount), b.full_name
$$;
revoke execute on function rent_status_all(date) from public, anon, authenticated;

-- What a signed-in user may see: their own row, or everyone for admin/monitor.
create or replace function rent_status(p_today date default current_date)
returns table (member_id uuid, full_name text, photo_path text, rent_amount numeric, rent_mode text,
               due_year int, due_month int, due_on date, paid numeric, is_paid boolean, late boolean, fined boolean,
               arrears_months int, arrears_amount numeric)
language sql stable security definer set search_path = public as $$
  select * from rent_status_all(p_today) x where x.member_id = current_member_id() or is_top()
$$;
revoke execute on function rent_status(date) from public, anon;
grant execute on function rent_status(date) to authenticated;

-- Members-only board: who has paid this cycle (no amounts).
create or replace function rent_board()
returns table (full_name text, is_paid boolean, rent_mode text)
language sql stable security definer set search_path = public as $$
  select x.full_name, x.is_paid, x.rent_mode from rent_status_all() x
  where current_member_id() is not null
  order by x.is_paid, x.full_name
$$;
revoke execute on function rent_board() from public, anon;
grant execute on function rent_board() to authenticated;

create or replace function set_member_rent(p_member uuid, p_amount numeric, p_mode text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update members set rent_amount = p_amount, rent_mode = coalesce(p_mode, rent_mode), updated_at = now() where id = p_member;
  if not found then raise exception 'member not found'; end if;
end $$;

create or replace function record_rent_payment(p_member uuid, p_year int, p_month int, p_amount numeric, p_paid_on date, p_note text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_top() then raise exception 'only admin'; end if;
  insert into rent_payments (member_id, year, month, amount, paid_on, note, recorded_by)
  values (p_member, p_year, p_month, p_amount, coalesce(p_paid_on, current_date), p_note, current_member_id())
  returning id into v_id;
  return v_id;
end $$;

create or replace function void_rent_payment(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update rent_payments set voided_at = now(), voided_by = current_member_id(), void_reason = p_reason
   where id = p_id and voided_at is null;
  if not found then raise exception 'payment not found'; end if;
end $$;

create or replace function update_rent_settings(p_due_day int, p_fine numeric, p_auto boolean, p_from date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update mess_settings set rent_due_day = p_due_day, fine_late_rent = p_fine, rent_fine_auto = p_auto,
         rent_tracking_from = coalesce(date_trunc('month', p_from)::date, rent_tracking_from), updated_at = now()
   where id = 1;
end $$;

-- Late rent fine (manual by default; automatic when rent_fine_auto). Goes to this month's meal account.
create or replace function impose_rent_fine(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_period uuid; r record; s mess_settings;
begin
  if not (is_top() or session_user in ('postgres', 'supabase_admin')) then raise exception 'only admin'; end if;
  select * into s from mess_settings where id = 1;
  select id into v_period from billing_periods where current_date between starts_on and ends_on and status = 'open';
  if v_period is null then raise exception 'month not open'; end if;
  select * into r from rent_status_all() x where x.member_id = p_member;
  if r.member_id is null or r.is_paid or not r.late then raise exception 'not late'; end if;
  if r.fined then return; end if;
  insert into fines (period_id, member_id, fine_date, reason, amount, imposed_by, rule_code, ref_date)
  values (v_period, p_member, current_date,
          format('রুম ভাড়া (%s/%s) %s তারিখের মধ্যে দেওয়া হয়নি', r.due_month, r.due_year, s.rent_due_day),
          s.fine_late_rent, current_member_id(), 'late_rent', r.due_on);
end $$;

revoke execute on function set_member_rent(uuid, numeric, text), record_rent_payment(uuid, int, int, numeric, date, text),
  void_rent_payment(uuid, text), update_rent_settings(int, numeric, boolean, date), impose_rent_fine(uuid) from public, anon;
grant execute on function set_member_rent(uuid, numeric, text), record_rent_payment(uuid, int, int, numeric, date, text),
  void_rent_payment(uuid, text), update_rent_settings(int, numeric, boolean, date), impose_rent_fine(uuid) to authenticated;

-- Nightly: reminder emails from 3 days before the due day, auto fines if switched on.
create or replace function rent_daily() returns integer
language plpgsql security definer set search_path = public as $$
declare s mess_settings; r record; n int := 0; d int := extract(day from current_date);
begin
  select * into s from mess_settings where id = 1;
  for r in select * from rent_status_all() x where not x.is_paid loop
    if d between s.rent_due_day - 3 and s.rent_due_day then
      perform queue_email(r.member_id, 'rent_reminder', to_char(current_date, 'YYYY-MM'),
        'রুম ভাড়ার কথা মনে করিয়ে দিচ্ছি — ' || s.rent_due_day || ' তারিখের মধ্যে',
        'রুম ভাড়া (' || r.due_month || '/' || r.due_year || ', ৳' || r.rent_amount::int || ') এখনো জমা হয়নি। '
        || s.rent_due_day || ' তারিখের মধ্যে মেস মনিটরের কাছে জমা দিন।'
        || '<br>একই সঙ্গে মিল ম্যানেজারকে ন্যূনতম ৳' || s.deposit_due_amount_1::int || ' ও বিদ্যুৎ বিলের ভাগ দিতে ভুলবেন না।');
      n := n + 1;
    elsif s.rent_fine_auto and r.late and not r.fined and d <= s.rent_due_day + 3 then
      begin
        perform impose_rent_fine(r.member_id);
        n := n + 1;
      exception when others then null;
      end;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function rent_daily() from public, anon, authenticated;

select cron.schedule('alif-rent-daily', '40 18 * * *', 'select public.rent_daily()');

-- fines.rule_code: allow the deposit rules from 0009 and late rent
alter table fines drop constraint fines_rule_code_check;
alter table fines add constraint fines_rule_code_check check (rule_code = any (array[
  'late_deposit_1', 'late_deposit_2', 'deposit_prev_due', 'deposit_new_manager', 'deposit_20th',
  'missed_market', 'missed_cleaning', 'missed_meeting', 'late_rent', 'other']));
