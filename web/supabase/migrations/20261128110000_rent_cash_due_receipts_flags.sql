-- =============================================================================
-- 0013 — Rent entries as cash (paid) or due (owed, paid later), a members-only monthly rent
-- board for the accounts page, and member flags (rent due / toilet turn not done) for cards.
-- =============================================================================

alter table rent_payments
  add column status text not null default 'paid' check (status in ('paid', 'due'));

-- Only cash entries count as paid.
do $$
declare d text := pg_get_functiondef('public.rent_status_all(date)'::regprocedure);
begin
  if position('from rent_payments rp where rp.voided_at is null group by 1, 2' in d) = 0 then
    raise exception 'rent_status_all text not as expected';
  end if;
  d := replace(d, 'from rent_payments rp where rp.voided_at is null group by 1, 2',
                  'from rent_payments rp where rp.voided_at is null and rp.status = ''paid'' group by 1, 2');
  execute d;
end $$;

drop function if exists record_rent_payment(uuid, int, int, numeric, date, text);
create or replace function record_rent_payment(p_member uuid, p_year int, p_month int, p_amount numeric, p_paid_on date,
                                               p_note text, p_status text default 'paid')
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_status not in ('paid', 'due') then raise exception 'bad status'; end if;
  insert into rent_payments (member_id, year, month, amount, paid_on, note, recorded_by, status)
  values (p_member, p_year, p_month, p_amount, coalesce(p_paid_on, current_date), p_note, current_member_id(), p_status)
  returning id into v_id;
  return v_id;
end $$;

-- A due entry is settled: it becomes cash on the given date.
create or replace function mark_rent_paid(p_id uuid, p_paid_on date default current_date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update rent_payments set status = 'paid', paid_on = coalesce(p_paid_on, current_date)
   where id = p_id and status = 'due' and voided_at is null;
  if not found then raise exception 'payment not found'; end if;
end $$;

revoke execute on function record_rent_payment(uuid, int, int, numeric, date, text, text), mark_rent_paid(uuid, date) from public, anon;
grant execute on function record_rent_payment(uuid, int, int, numeric, date, text, text), mark_rent_paid(uuid, date) to authenticated;

-- Members-only: everyone's rent for one month — paid or not, on which date, advance or month-end. No amounts.
create or replace function rent_month_board(p_year int, p_month int)
returns table (member_id uuid, full_name text, rent_mode text, is_paid boolean, paid_on date, has_due_entry boolean, arrears_months int)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, m.rent_mode,
         coalesce(p.amt, 0) >= m.rent_amount, p.last_paid,
         exists (select 1 from rent_payments d where d.member_id = m.id and d.voided_at is null and d.status = 'due'
                   and d.year = p_year and d.month = p_month),
         coalesce(a.arrears_months, 0)
  from members m
  left join lateral (
    select sum(rp.amount) amt, max(rp.paid_on) last_paid from rent_payments rp
    where rp.member_id = m.id and rp.voided_at is null and rp.status = 'paid' and rp.year = p_year and rp.month = p_month
  ) p on true
  left join rent_status_all() a on a.member_id = m.id
  where current_member_id() is not null
    and m.member_type = 'boarder' and m.status = 'active' and coalesce(m.rent_amount, 0) > 0
  order by 4, 2
$$;
revoke execute on function rent_month_board(int, int) from public, anon;
grant execute on function rent_month_board(int, int) to authenticated;

-- Members-only flags shown on member cards: rent due (late this cycle or older months unpaid),
-- toilet turns passed without being done (last 60 days).
create or replace function member_flags()
returns table (member_id uuid, rent_due boolean, cleaning_due int)
language sql stable security definer set search_path = public as $$
  select m.id,
         coalesce((select (not x.is_paid and x.late) or x.arrears_months > 0 from rent_status_all() x where x.member_id = m.id), false),
         (select count(*)::int from cleaning_duties cd
           where cd.member_id = m.id and cd.status in ('assigned', 'missed')
             and cd.duty_date < current_date and cd.duty_date >= current_date - 60)
  from members m
  where current_member_id() is not null and m.status = 'active'
$$;
revoke execute on function member_flags() from public, anon;
grant execute on function member_flags() to authenticated;
