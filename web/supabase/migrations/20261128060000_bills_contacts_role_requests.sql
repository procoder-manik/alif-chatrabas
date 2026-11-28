-- =============================================================================
-- 0008 — Electricity bill copies + history for the website, mess owner / khala info,
-- role requests (registration and profile), current managers.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Bill copies: public bucket (the website shows the paper bill in a popup); managers upload.
-- Files: bills/<shared_expense_id>/<time>.<ext>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('bills', 'bills', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create or replace function can_manage_bills() returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or has_role('monitor') or has_role('online_manager') or is_meal_manager_now()
$$;
revoke execute on function can_manage_bills() from public, anon;
grant execute on function can_manage_bills() to authenticated;

create policy bills_read on storage.objects for select using (bucket_id = 'bills');
create policy bills_write on storage.objects for insert to authenticated with check (bucket_id = 'bills' and public.can_manage_bills());
create policy bills_delete on storage.objects for delete to authenticated using (bucket_id = 'bills' and public.can_manage_bills());

create or replace function set_bill_image(p_expense uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_manage_bills() then raise exception 'not allowed'; end if;
  if p_path is not null and split_part(p_path, '/', 1) <> p_expense::text then raise exception 'wrong folder'; end if;
  update shared_expenses set bill_image_path = p_path where id = p_expense;
  if not found then raise exception 'bill not found'; end if;
end $$;
revoke execute on function set_bill_image(uuid, text) from public, anon;
grant execute on function set_bill_image(uuid, text) to authenticated;

-- Every electricity bill, newest first (for the website's bill page and popup).
create function public_electricity_bills()
returns table (id uuid, year smallint, month smallint, amount numeric, due_date date, status bill_status, paid_on date,
               expense_date date, description text, bill_image_path text)
language sql stable security definer set search_path = public as $$
  select se.id, bp.year, bp.month, se.amount, se.due_date, se.status, se.paid_on, se.expense_date, se.description, se.bill_image_path
  from shared_expenses se
  join expense_categories ec on ec.id = se.category_id
  join billing_periods bp on bp.id = se.period_id
  where ec.code = 'electricity' and se.voided_at is null
  order by bp.year desc, bp.month desc, se.expense_date desc
  limit 36
$$;
grant execute on function public_electricity_bills() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Mess owner, khala (cook) and other contacts shown on the members page.
-- ---------------------------------------------------------------------------
create table mess_contacts (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('owner', 'khala', 'other')),
  name        text not null,
  title_bn    text,              -- e.g. "মেস মালিক", "রাঁধুনি (খালা)"
  phone       text,
  show_phone  boolean not null default true,
  address     text,
  note        text,              -- e.g. working hours, since when, rent payment info
  photo_path  text,              -- gallery bucket: contacts/<id>/…
  since       date,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
alter table mess_contacts enable row level security;
-- raw rows only for signed-in members; visitors go through public_mess_contacts(), which hides phones on request
create policy contacts_read on mess_contacts for select to authenticated using (current_member_id() is not null);
create policy contacts_write on mess_contacts for all to authenticated
  using (is_admin() or has_role('monitor')) with check (is_admin() or has_role('monitor'));

-- Public view: phone only when allowed.
create function public_mess_contacts()
returns table (id uuid, kind text, name text, title_bn text, phone text, address text, note text, photo_path text, since date)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.name, c.title_bn,
         case when c.show_phone or current_member_id() is not null then c.phone end,
         c.address, c.note, c.photo_path, c.since
  from mess_contacts c order by case c.kind when 'owner' then 0 when 'khala' then 1 else 2 end, c.sort_order, c.created_at
$$;
grant execute on function public_mess_contacts() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Role requests: a member asks for a role (at registration or from the profile);
-- only the admin can grant it. Asking never gives any power by itself.
-- ---------------------------------------------------------------------------
create table role_requests (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references members(id) on delete cascade,
  role        text not null check (role in ('meal_manager', 'monitor', 'online_manager', 'dev_manager')),
  note        text,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by  uuid references members(id),
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index role_requests_one_pending on role_requests (member_id, role) where status = 'pending';
alter table role_requests enable row level security;
create policy role_requests_read on role_requests for select to authenticated
  using (member_id = current_member_id() or is_admin() or has_role('monitor'));

alter table member_link_requests
  add column requested_role text check (requested_role in ('meal_manager', 'monitor', 'online_manager', 'dev_manager'));

create or replace function request_role(p_role text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := current_member_id();
begin
  if me is null then raise exception 'no linked member profile'; end if;
  if p_role not in ('meal_manager', 'monitor', 'online_manager', 'dev_manager') then raise exception 'unknown role'; end if;
  insert into role_requests (member_id, role, note) values (me, p_role, p_note)
  on conflict (member_id, role) where status = 'pending' do update set note = excluded.note, created_at = now();
end $$;

create or replace function cancel_role_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update role_requests set status = 'cancelled', decided_at = now()
   where id = p_request and member_id = current_member_id() and status = 'pending';
  if not found then raise exception 'request not found'; end if;
end $$;

-- Approve: meal manager → the month containing p_from; other roles → assign_role from p_from.
create or replace function decide_role_request(p_request uuid, p_approve boolean, p_from date default current_date) returns void
language plpgsql security definer set search_path = public as $$
declare r role_requests; v_period uuid;
begin
  if not is_admin() then raise exception 'only admin'; end if;
  select * into r from role_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    if r.role = 'meal_manager' then
      select id into v_period from billing_periods where coalesce(p_from, current_date) between starts_on and ends_on;
      if v_period is null then raise exception 'month not open'; end if;
      perform set_meal_manager(v_period, r.member_id);
    else
      perform assign_role(r.role, r.member_id, coalesce(p_from, current_date), r.note);
    end if;
  end if;
  update role_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = p_request;
end $$;

-- Registration claim now carries the role the person said they hold (optional).
drop function if exists request_member_link(uuid, text);
create or replace function request_member_link(p_member uuid, p_note text default null, p_role text default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'already linked'; end if;
  if not exists (select 1 from members where id = p_member and user_id is null) then raise exception 'profile already taken'; end if;
  if p_role is not null and p_role not in ('meal_manager', 'monitor', 'online_manager', 'dev_manager') then p_role := null; end if;
  update member_link_requests set status = 'rejected', decided_at = now() where user_id = auth.uid() and status = 'pending';
  insert into member_link_requests (user_id, member_id, email, note, requested_role)
  values (auth.uid(), p_member, (select email from auth.users where id = auth.uid()), p_note, p_role);
end $$;

-- Approving a registration also files its role request for the admin to decide separately.
create or replace function decide_member_link(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare r member_link_requests;
begin
  if not is_admin() then raise exception 'only admin'; end if;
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

revoke execute on function request_role(text, text), cancel_role_request(uuid), decide_role_request(uuid, boolean, date),
  request_member_link(uuid, text, text), decide_member_link(uuid, boolean) from public, anon;
grant execute on function request_role(text, text), cancel_role_request(uuid), decide_role_request(uuid, boolean, date),
  request_member_link(uuid, text, text), decide_member_link(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Current managers (as decided by the mess): monitor Manik, development manager Sagor,
-- meal manager for the current month Mujahid.
-- ---------------------------------------------------------------------------
insert into role_assignments (member_id, role, starts_on, note)
select m.id, v.role, date_trunc('month', current_date)::date, 'প্রথম দায়িত্ব বণ্টন'
from (values ('Manik', 'monitor'), ('Sagor', 'dev_manager')) v(name, role)
join members m on m.full_name = v.name
where not exists (select 1 from role_assignments ra where ra.role = v.role
                  and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date));

update billing_periods set meal_manager_id = (select id from members where full_name = 'Mujahid')
where current_date between starts_on and ends_on and meal_manager_id is null;
