-- =============================================================================
-- 0007 — Admin changes managers: meal manager per month, and monitor / online / development
-- manager from a chosen date (the previous holder's term ends the day before).
-- =============================================================================

create or replace function assign_role(p_role text, p_member uuid, p_from date default current_date, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'only admin'; end if;
  if p_role not in ('monitor', 'online_manager', 'dev_manager') then raise exception 'unknown role'; end if;
  p_from := coalesce(p_from, current_date);
  if p_member is not null and not exists (select 1 from members where id = p_member and status = 'active') then
    raise exception 'member not active';
  end if;
  -- planned terms that had not started yet are replaced
  delete from role_assignments where role = p_role and starts_on >= p_from;
  -- the current holder's term ends the day before
  update role_assignments set ends_on = p_from - 1
   where role = p_role and starts_on < p_from and (ends_on is null or ends_on >= p_from);
  if p_member is not null then
    insert into role_assignments (member_id, role, starts_on, note) values (p_member, p_role, p_from, p_note);
  end if;
end $$;

create or replace function set_meal_manager(p_period uuid, p_member uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'only admin'; end if;
  if p_member is not null and not exists (select 1 from members where id = p_member and status = 'active' and member_type = 'boarder') then
    raise exception 'member not active';
  end if;
  update billing_periods set meal_manager_id = p_member where id = p_period;
  if not found then raise exception 'period not found'; end if;
end $$;

revoke execute on function assign_role(text, uuid, date, text), set_meal_manager(uuid, uuid) from public, anon;
grant execute on function assign_role(text, uuid, date, text), set_meal_manager(uuid, uuid) to authenticated;
