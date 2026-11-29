-- =============================================================================
-- 0028 — Adding members, members leaving the mess, and coming back.
--   member_leave(): status past + left_on; their duties after that day are taken off
--   (toilet turns cancelled, market turns reassigned) so the manager can give them to someone.
--   member_rejoin(): back to active.
--   member_delete(): only for a name entered by mistake — never once it has any ledger history.
-- =============================================================================

create or replace function member_leave(p_member uuid, p_left_on date) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; c int;
begin
  if not is_top() then raise exception 'only admin'; end if;
  update members set status = 'past', left_on = p_left_on, updated_at = now() where id = p_member;
  if not found then raise exception 'member not found'; end if;
  update cleaning_duties set status = 'cancelled', note = trim(both ' ' from coalesce(note, '') || ' মেস ছেড়েছেন')
   where member_id = p_member and duty_date > p_left_on and status = 'assigned';
  get diagnostics c = row_count; n := n + c;
  update market_shoppers s set status = 'reassigned', note = trim(both ' ' from coalesce(s.note, '') || ' মেস ছেড়েছেন')
    from market_days d
   where s.market_day_id = d.id and s.member_id = p_member and s.status = 'assigned'
     and d.market_date > p_left_on and d.status = 'planned';
  get diagnostics c = row_count; n := n + c;
  return n;  -- duties freed
end $$;
revoke execute on function member_leave(uuid, date) from public, anon;
grant execute on function member_leave(uuid, date) to authenticated;

create or replace function member_rejoin(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update members set status = 'active', left_on = null, updated_at = now() where id = p_member;
  if not found then raise exception 'member not found'; end if;
end $$;
revoke execute on function member_rejoin(uuid) from public, anon;
grant execute on function member_rejoin(uuid) to authenticated;

create or replace function member_delete(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if exists (select 1 from meal_entries where member_id = p_member)
     or exists (select 1 from deposits where member_id = p_member)
     or exists (select 1 from member_statements where member_id = p_member)
     or exists (select 1 from fines where member_id = p_member)
     or exists (select 1 from rent_payments where member_id = p_member)
     or exists (select 1 from member_charges where member_id = p_member and kind <> 'development_fee')
     or exists (select 1 from market_shoppers where member_id = p_member and status <> 'assigned')
     or exists (select 1 from cleaning_duties where member_id = p_member and status in ('done', 'missed'))
     or exists (select 1 from members where id = p_member and user_id is not null) then
    raise exception 'has history';
  end if;
  -- the automatic one-time development fee written when the name was added
  delete from member_charges where member_id = p_member and kind = 'development_fee';
  delete from cleaning_duties where member_id = p_member;
  delete from market_shoppers where member_id = p_member;
  delete from rice_entries where member_id = p_member;
  delete from guest_meals where host_member_id = p_member;
  delete from members where id = p_member;
end $$;
revoke execute on function member_delete(uuid) from public, anon;
grant execute on function member_delete(uuid) to authenticated;
