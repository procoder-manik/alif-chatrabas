-- =============================================================================
-- 0014 — Pre-launch hardening: monitor may close a month, pg_net out of the public schema,
-- trigger functions not callable over the API, faster RLS check, indexes on hot foreign keys.
-- =============================================================================

-- Monitor ≈ admin: may close any open month (the month's meal manager still can too).
do $$
declare d text := pg_get_functiondef('public.close_period(uuid,text)'::regprocedure);
begin
  if position('if not (is_admin() or (v_period.status = ''open'' and v_period.meal_manager_id = v_me)) then' in d) = 0 then
    raise exception 'close_period text not as expected';
  end if;
  d := replace(d, 'if not (is_admin() or (v_period.status = ''open'' and v_period.meal_manager_id = v_me)) then',
                  'if not (is_admin() or (v_period.status = ''open'' and (has_role(''monitor'') or v_period.meal_manager_id = v_me))) then');
  execute d;
end $$;

-- pg_net belongs in the extensions schema (its functions stay in schema "net").
drop extension if exists pg_net;
create extension pg_net with schema extensions;

-- Trigger functions are not meant to be called through the API.
revoke execute on function trg_fine_email(), trg_due_email(), trg_welcome_email() from public, anon, authenticated;

-- Evaluate auth.uid() once per query, not per row.
drop policy if exists link_req_own_read on member_link_requests;
create policy link_req_own_read on member_link_requests for select to authenticated
  using (user_id = (select auth.uid()) or can_approve_members());

-- Indexes for the foreign keys the app filters or joins on most.
create index if not exists deposits_member_id_idx on deposits (member_id);
create index if not exists fines_member_id_idx on fines (member_id);
create index if not exists market_shoppers_member_id_idx on market_shoppers (member_id);
create index if not exists cleaning_duties_toilet_id_idx on cleaning_duties (toilet_id);
create index if not exists shared_expenses_category_id_idx on shared_expenses (category_id);
create index if not exists gallery_media_album_id_idx on gallery_media (album_id);
create index if not exists invoices_period_id_idx on invoices (period_id);
create index if not exists invoices_member_id_idx on invoices (member_id);
create index if not exists member_statements_member_id_idx on member_statements (member_id);
create index if not exists room_assignments_room_id_idx on room_assignments (room_id);
create index if not exists feast_participants_member_id_idx on feast_participants (member_id);
create index if not exists market_items_market_day_id_idx on market_items (market_day_id);
create index if not exists member_link_requests_member_id_idx on member_link_requests (member_id);
create index if not exists email_outbox_member_id_idx on email_outbox (member_id);
