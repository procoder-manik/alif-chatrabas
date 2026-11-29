-- =============================================================================
-- 0037 — A manager can write why a swap / make-up request was turned down; the member sees it
--   and the fine stays.
-- =============================================================================
alter table duty_makeup_requests add column if not exists decision_note text;

create or replace function decide_duty_makeup_note(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform decide_duty_makeup(p_request, p_approve);
  update duty_makeup_requests set decision_note = nullif(trim(p_note), '') where id = p_request;
end $$;
revoke execute on function decide_duty_makeup_note(uuid, boolean, text) from public, anon;
grant execute on function decide_duty_makeup_note(uuid, boolean, text) to authenticated;
