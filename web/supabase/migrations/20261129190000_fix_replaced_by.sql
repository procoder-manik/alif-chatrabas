-- =============================================================================
-- 0039 — Two fixes for swap / make-up requests.
--   * replaced_by_id points at the NEW shopper / duty row, not at a member: approving a request with a
--     replacement failed with "market_shoppers_replaced_by_id_fkey".
--   * Choosing as one's own new date a date the replacement already has is a swap: it is stored as one
--     (also for the request already waiting).
-- =============================================================================
do $$
declare src text;
begin
  src := pg_get_functiondef('decide_duty_makeup'::regproc);
  src := replace(src, 'declare r duty_makeup_requests; c cleaning_duties; s market_shoppers; v_day uuid; v_period uuid; v_code text;',
                      'declare r duty_makeup_requests; c cleaning_duties; s market_shoppers; v_day uuid; v_period uuid; v_code text; v_new uuid;');
  -- market: write the replacement first, then point the old row at it
  src := replace(src,
'      update market_shoppers set status = ''reassigned'', replaced_by_id = r.replacement_id,
             note = trim(both '' '' from coalesce(note, '''') || '' বদলি / নতুন তারিখ'')
       where id = s.id;
      if r.replacement_id is not null then
        insert into market_shoppers (market_day_id, member_id, status, note)
        values (s.market_day_id, r.replacement_id, case when v_past then ''done'' else ''assigned'' end::duty_status, ''বদলি হিসেবে'')
        on conflict do nothing;
      end if;',
'      update market_shoppers set status = ''reassigned'',
             note = trim(both '' '' from coalesce(note, '''') || '' বদলি / নতুন তারিখ'')
       where id = s.id;
      if r.replacement_id is not null then
        insert into market_shoppers (market_day_id, member_id, status, note)
        values (s.market_day_id, r.replacement_id, case when v_past then ''done'' else ''assigned'' end::duty_status, ''বদলি হিসেবে'')
        on conflict do nothing
        returning id into v_new;
        update market_shoppers set replaced_by_id = v_new where id = s.id and v_new is not null;
      end if;');
  if position('returning id into v_new' in src) = 0 then raise exception 'decide_duty_makeup patch did not apply'; end if;
  execute src;

  -- requesting: own date = a date the replacement already has → swap
  src := pg_get_functiondef('request_duty_makeup'::regproc);
  src := replace(src,
'  if p_date is null and p_replacement is null then raise exception ''nothing asked''; end if;',
'  if p_swap is null and p_replacement is not null and p_date is not null then
    if p_kind = ''cleaning'' then
      select id into p_swap from cleaning_duties where member_id = p_replacement and duty_date = p_date and status = ''assigned'' limit 1;
    else
      select s.id into p_swap from market_shoppers s join market_days d on d.id = s.market_day_id
       where s.member_id = p_replacement and d.market_date = p_date and s.status = ''assigned'' and d.deleted_at is null limit 1;
    end if;
  end if;
  if p_date is null and p_replacement is null then raise exception ''nothing asked''; end if;');
  if position('select id into p_swap' in src) = 0 then raise exception 'request_duty_makeup patch did not apply'; end if;
  execute src;
end $$;

-- the request already waiting
update duty_makeup_requests r set swap_duty_id = (
    select s.id from market_shoppers s join market_days d on d.id = s.market_day_id
     where s.member_id = r.replacement_id and d.market_date = r.requested_date and s.status = 'assigned' and d.deleted_at is null limit 1)
 where r.status = 'pending' and r.kind = 'market' and r.swap_duty_id is null and r.replacement_id is not null and r.requested_date is not null;
update duty_makeup_requests r set swap_duty_id = (
    select cd.id from cleaning_duties cd where cd.member_id = r.replacement_id and cd.duty_date = r.requested_date and cd.status = 'assigned' limit 1)
 where r.status = 'pending' and r.kind = 'cleaning' and r.swap_duty_id is null and r.replacement_id is not null and r.requested_date is not null;
