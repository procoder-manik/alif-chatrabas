-- =============================================================================
-- 0030 — The 10th again: by the 10th, last month's dues to the old manager plus ৳1000 to the new
--   one; if not, ৳50 (once a month). After the 20th, more than ৳200 behind is ৳100 on its own,
--   so both can add up to ৳150.
-- =============================================================================
alter table mess_settings add column if not exists fine_after_20th numeric not null default 100;
update mess_settings set fine_late_deposit = 50, fine_after_20th = 100 where id = 1;

create or replace function rule_fine_candidates(p_period uuid)
returns table(member_id uuid, full_name text, rule_code text, ref_date date, amount numeric, reason_bn text)
language sql stable security definer set search_path = public as $$
  with p as (select * from billing_periods where id = p_period),
  s as (select * from mess_settings where id = 1),
  today as (select (now() at time zone 'Asia/Dhaka')::date d),
  roster as (
    select m.id, m.full_name, m.joined_on from members m, p
    where m.member_type = 'boarder' and m.status = 'active' and m.joined_on <= p.ends_on
  ),
  prev as (select bp.id from billing_periods bp, p where bp.starts_on < p.starts_on order by bp.starts_on desc limit 1),
  owed as (select st.member_id, -st.closing_balance amt from member_statements st
           where st.period_id = (select id from prev) and st.is_current and st.closing_balance < 0),
  d10 as (select make_date(p.year, p.month, s.deposit_due_day_1) due from p, s),
  by10 as (select r.id, coalesce(sum(dp.amount), 0) amt from roster r
           left join deposits dp on dp.member_id = r.id and dp.period_id = p_period and dp.voided_at is null
                                and dp.deposited_on <= (select due from d10)
           group by r.id),
  cand as (
    select r.id, r.full_name, 'deposit_10th'::text code, s.fine_late_deposit amt,
           case when coalesce(o.amt, 0) > 0
                then format('%s তারিখের মধ্যে আগের ম্যানেজারের বকেয়া ৳%s ও নতুন ম্যানেজারকে ৳%s জমা হয়নি (জমা ৳%s)',
                            s.deposit_due_day_1, o.amt::int, s.deposit_due_amount_1::int, b.amt::int)
                else format('%s তারিখের মধ্যে নতুন ম্যানেজারকে ৳%s জমা হয়নি (জমা ৳%s)', s.deposit_due_day_1, s.deposit_due_amount_1::int, b.amt::int) end reason
    from roster r join by10 b on b.id = r.id left join owed o on o.member_id = r.id cross join s cross join d10 cross join today
    where today.d > d10.due and r.joined_on <= d10.due and b.amt < coalesce(o.amt, 0) + s.deposit_due_amount_1
    union all
    select r.id, r.full_name, 'deposit_20th'::text code, s.fine_after_20th amt,
           format('%s তারিখের পর মিলের টাকা ৳%s বাকি (সীমা ৳%s)', s.deposit_due_day_2, h.money_due::int, s.money_owed_limit::int) reason
    from roster r join member_holds(p_period) h on h.member_id = r.id cross join s cross join p cross join today
    where today.d > make_date(p.year, p.month, s.deposit_due_day_2) and h.money_due > s.money_owed_limit
    union all
    select r.id, r.full_name, 'missed_cleaning', s.fine_missed_cleaning,
           'টয়লেট পরিষ্কার করা হয়নি (' || string_agg(to_char(cd.duty_date, 'DD/MM'), ', ' order by cd.duty_date) || ')'
    from cleaning_duties cd join roster r on r.id = cd.member_id cross join p cross join s cross join today
    where cd.duty_date between p.starts_on and p.ends_on
      and (cd.status = 'missed' or (cd.status = 'assigned' and cd.duty_date < today.d - 1))
    group by r.id, r.full_name, s.fine_missed_cleaning
    union all
    select r.id, r.full_name, 'missed_market', s.fine_missed_market,
           'বাজার করা হয়নি (' || string_agg(to_char(md.market_date, 'DD/MM'), ', ' order by md.market_date) || ')'
    from market_shoppers ms join market_days md on md.id = ms.market_day_id
    join roster r on r.id = ms.member_id cross join s
    where md.period_id = p_period and ms.status = 'missed'
    group by r.id, r.full_name, s.fine_missed_market
  )
  select c.id, c.full_name, c.code, p.starts_on, c.amt, c.reason
  from cand c cross join p
  where not exists (   -- once a month; a waived fine is not imposed again
    select 1 from fines f where f.period_id = p_period and f.member_id = c.id and f.rule_code = c.code
  )
  order by c.full_name
$$;


-- The rule book follows the new rules (rules 5, 9, 10 reworded; rice added after rule 12).
update mess_rules set text_bn = 'বাজার বাধ্যতামূলক করিতে হবে (না করিলে ৫০ টাকা জরিমানা, মাসে একবার)।' where sort_order = 5;
update mess_rules set text_bn = '১০ তারিখের মধ্যে আগের ম্যানেজারের বকেয়া শোধ ও নতুন ম্যানেজারকে ১,০০০ টাকা জমা না করিলে ৫০ টাকা জরিমানা। ২০ তারিখের পর মিলের খরচ জমার চেয়ে ২০০ টাকার বেশি হলে আরও ১০০ টাকা জরিমানা (দুইটাই হলে ১৫০ টাকা)। কম মিল খেলেও অন্তত ১৪ মিলের টাকা দিতে হবে।' where sort_order = 9;
update mess_rules set text_bn = 'মিলের খরচ জমার চেয়ে ২০০ টাকার বেশি হলে পরের দিন থেকে মিল বন্ধ থাকিবে; টাকা জমা দিলে আবার চালু হবে।' where sort_order = 10;
update mess_rules set text_bn = 'নির্ধারিত তারিখে বাথরুম পরিষ্কার না করিলে ৫০ টাকা জরিমানা (মাসে একবার)।' where sort_order = 11;
update mess_rules set sort_order = sort_order + 1 where sort_order >= 13;
insert into mess_rules (sort_order, text_bn, is_active)
values (13, 'চালের জমার চেয়ে ২০ পটের বেশি চাল খরচ হলে মিল চলবে, কিন্তু মিলে চাল দেওয়া হবে না; চাল জমা দিলে আবার চালু হবে।', true);
