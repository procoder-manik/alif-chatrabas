-- =============================================================================
-- 0023 — Login accounts for the admin / mess monitor: see every account, free a
-- profile (unlink) or delete the account completely. Deleting an account removes
-- the login and its requests; the member's ledger history stays, and the name can
-- be claimed again.
-- =============================================================================

create or replace function admin_list_accounts()
returns table (user_id uuid, email text, provider text, created_at timestamptz, last_sign_in_at timestamptz,
               member_id uuid, member_name text, pending_member text, is_me boolean)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, coalesce(u.raw_app_meta_data->>'provider', 'email'), u.created_at, u.last_sign_in_at,
         m.id, m.full_name,
         (select pm.full_name from member_link_requests r join members pm on pm.id = r.member_id
           where r.user_id = u.id and r.status = 'pending' limit 1),
         u.id = auth.uid()
  from auth.users u
  left join members m on m.user_id = u.id
  where is_top()
  order by m.full_name nulls first, u.created_at desc
$$;
revoke execute on function admin_list_accounts() from public, anon;
grant execute on function admin_list_accounts() to authenticated;

-- Shared checks: only admin/monitor, never yourself, and only an admin may touch an admin's login.
create or replace function admin_account_guard(p_user uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare v_member uuid;
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_user = auth.uid() then raise exception 'not yourself'; end if;
  select id into v_member from members where user_id = p_user;
  if v_member is not null and not has_role('admin') and exists (
       select 1 from role_assignments where member_id = v_member and role = 'admin'
         and starts_on <= current_date and (ends_on is null or ends_on >= current_date)) then
    raise exception 'admin account';
  end if;
end $$;
revoke execute on function admin_account_guard(uuid) from public, anon, authenticated;

-- Free the member profile; the login stays (they can request again).
create or replace function admin_unlink_account(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform admin_account_guard(p_user);
  update members set user_id = null, updated_at = now() where user_id = p_user;
  update member_link_requests set status = 'rejected', decided_by = current_member_id(), decided_at = now()
   where user_id = p_user and status = 'pending';
end $$;
revoke execute on function admin_unlink_account(uuid) from public, anon;
grant execute on function admin_unlink_account(uuid) to authenticated;

-- Delete the login completely (from the database too).
create or replace function admin_delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform admin_account_guard(p_user);
  update members set user_id = null, updated_at = now() where user_id = p_user;
  delete from auth.users where id = p_user;
  if not found then raise exception 'account not found'; end if;
end $$;
revoke execute on function admin_delete_account(uuid) from public, anon;
grant execute on function admin_delete_account(uuid) to authenticated;

-- (0021 follow-up) Auto-fill only today's and later market days, never old unfinished ones.
create or replace function fill_period_markets(p_period uuid) returns int
language plpgsql security definer set search_path = public as $$
declare r record; total int := 0;
begin
  if not (is_top() or is_meal_manager_now() or has_role('online_manager')) then raise exception 'not allowed'; end if;
  for r in select id from market_days
           where period_id = p_period and status = 'planned' and deleted_at is null
             and market_date >= (now() at time zone 'Asia/Dhaka')::date
           order by market_date loop
    total := total + (case when fill_market_from_menu(r.id) > 0 then 1 else 0 end);
  end loop;
  return total;
end $$;
