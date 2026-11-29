-- =============================================================================
-- 0027 — A manager may take back an approval to fix a market day, then approve it again.
-- While unapproved the day does not count in the month (only approved days do).
-- =============================================================================
create or replace function unapprove_market_day(p_day uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can_edit_period((select period_id from market_days where id = p_day)) then raise exception 'not allowed'; end if;
  update market_days set status = 'done', approved_by = null, approved_at = null
   where id = p_day and status = 'approved' and deleted_at is null;
  if not found then raise exception 'not approved'; end if;
end $$;
revoke execute on function unapprove_market_day(uuid) from public, anon;
grant execute on function unapprove_market_day(uuid) to authenticated;
