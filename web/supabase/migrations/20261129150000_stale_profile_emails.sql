-- =============================================================================
-- 0035 — A login's email stayed on the profile after the login was unlinked or deleted, so the
--   same email could not be linked to anyone again ("members_email_uq"). Now:
--   * unlinking / deleting a login also takes its email off the profile;
--   * approving a link first frees the email from any other profile that only holds a stale copy
--     (that profile has no login, or its login uses a different email).
-- =============================================================================

create or replace function free_stale_member_email(p_email text, p_keep uuid)
returns void language sql security definer set search_path = public, auth as $$
  update members m set email = null, updated_at = now()
   where p_email is not null and lower(m.email) = lower(p_email) and m.id <> p_keep
     and (m.user_id is null
          or not exists (select 1 from auth.users u where u.id = m.user_id and lower(u.email) = lower(p_email)));
$$;
revoke execute on function free_stale_member_email(text, uuid) from public, anon, authenticated;

create or replace function decide_member_link(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r member_link_requests;
begin
  if not can_approve_members() then raise exception 'only admin'; end if;
  select * into r from member_link_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    perform free_stale_member_email(r.email, r.member_id);
    update members set user_id = r.user_id,
           email = coalesce(email, case when not exists (select 1 from members x where lower(x.email) = lower(r.email) and x.id <> r.member_id)
                                        then r.email end),
           updated_at = now()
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

create or replace function admin_unlink_account(p_user uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_email text;
begin
  perform admin_account_guard(p_user);
  select email into v_email from auth.users where id = p_user;
  update members set user_id = null,
         email = case when lower(email) = lower(v_email) then null else email end,
         updated_at = now()
   where user_id = p_user;
  update member_link_requests set status = 'rejected', decided_by = current_member_id(), decided_at = now()
   where user_id = p_user and status = 'pending';
end $$;

create or replace function admin_delete_account(p_user uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_email text;
begin
  perform admin_account_guard(p_user);
  select email into v_email from auth.users where id = p_user;
  update members set user_id = null,
         email = case when lower(email) = lower(v_email) then null else email end,
         updated_at = now()
   where user_id = p_user;
  delete from auth.users where id = p_user;
  if not found then raise exception 'account not found'; end if;
end $$;

-- clear the copies already left behind (profile's login uses another email, or no login)
update members m set email = null, updated_at = now()
 where m.email is not null
   and exists (select 1 from auth.users u where lower(u.email) = lower(m.email) and u.id is distinct from m.user_id);
