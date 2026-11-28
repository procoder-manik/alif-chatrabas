-- =============================================================================
-- 0022 — Join requests by e-mail.
--   * A new "this profile is me" request e-mails everyone who can approve it:
--     admin, mess monitor, online manager and this month's meal manager.
--   * The online manager may approve too.
--   * Approval → the member gets "আপনার সদস্যপদ অনুমোদিত হয়েছে"; rejection → a short note.
-- =============================================================================

create or replace function can_approve_members() returns boolean
language sql stable security definer set search_path = public as $$
  select is_top() or is_meal_manager_now() or has_role('online_manager')
$$;

-- queue_email gains an optional button (label + path); the old 5-argument calls keep working.
drop function if exists queue_email(uuid, text, text, text, text);
create function queue_email(p_member uuid, p_kind text, p_ref text, p_subject text, p_body text,
                            p_button text default 'আমার হিসাব দেখুন', p_path text default '/dashboard/me') returns void
language plpgsql security definer set search_path = public as $$
declare v_to text := member_email(p_member); v_name text;
begin
  if v_to is null then return; end if;
  select replace(replace(full_name, '<', ''), '>', '') into v_name from members where id = p_member;
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (p_member, v_to, p_kind, p_ref, p_subject,
    email_html(
      case p_kind when 'fine' then 'জরিমানার নোটিশ' when 'due' then 'মাসের হিসাব ও বকেয়া'
                  when 'welcome' then 'সদস্যপদ অনুমোদিত' when 'join_request' then 'সদস্যপদের অনুরোধ' else 'নোটিশ' end,
      '<p style="margin:0 0 14px">প্রিয় <b>' || coalesce(v_name, 'সদস্য') || '</b>,</p>' || p_body,
      p_button, p_path))
  on conflict (kind, member_id, ref) do nothing;
end $$;
revoke execute on function queue_email(uuid, text, text, text, text, text, text) from public, anon, authenticated;

-- Everyone who can approve a join request today.
create or replace function member_approvers() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct member_id from role_assignments
   where role in ('admin', 'monitor', 'online_manager')
     and starts_on <= current_date and (ends_on is null or ends_on >= current_date)
  union
  select meal_manager_id from billing_periods
   where status = 'open' and meal_manager_id is not null and current_date between starts_on and ends_on
$$;
revoke execute on function member_approvers() from public, anon, authenticated;

create or replace function trg_join_request_email() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_profile text; v_mail text; a uuid;
begin
  select full_name into v_profile from members where id = new.member_id;
  v_mail := coalesce(new.email, (select email from auth.users where id = new.user_id));

  if tg_op = 'INSERT' and new.status = 'pending' then
    for a in select * from member_approvers() loop
      perform queue_email(a, 'join_request', new.id::text,
        'নতুন সদস্যপদের অনুরোধ: ' || coalesce(v_profile, ''),
        'একজন নতুন অ্যাকাউন্ট খুলে নিজেকে মেসের খাতার <b>' || coalesce(v_profile, '—') || '</b> হিসেবে দাবি করেছেন।'
        || '<br>ইমেইল: <b>' || coalesce(replace(replace(v_mail, '<', ''), '>', ''), '—') || '</b>'
        || case when nullif(trim(new.note), '') is not null then '<br>বার্তা: ' || replace(replace(new.note, '<', ''), '>', '') else '' end
        || '<br><br>সত্যিই এই সদস্য হলে ড্যাশবোর্ডের ‘সদস্য’ পাতা থেকে অনুমোদন দিন, না হলে বাতিল করুন।',
        'অনুরোধ দেখুন', '/dashboard/members');
    end loop;

  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'rejected' and v_mail is not null then
    insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
    values (null, v_mail, 'join_rejected', new.id::text, 'সদস্যপদের অনুরোধ গ্রহণ করা হয়নি — আলিফ ছাত্রাবাস',
      email_html('সদস্যপদের অনুরোধ',
        '<p style="margin:0 0 14px">আসসালামু আলাইকুম,</p>'
        || 'আপনি মেসের খাতার <b>' || coalesce(v_profile, '—') || '</b> হিসেবে যে অনুরোধ পাঠিয়েছিলেন, তা এবার গ্রহণ করা হয়নি।'
        || '<br>ভুল নাম বেছে থাকলে আবার লগইন করে সঠিক নাম বেছে অনুরোধ পাঠান, অথবা মেস মনিটরের সঙ্গে যোগাযোগ করুন।',
        'আবার চেষ্টা করুন', '/pending'))
    on conflict (kind, member_id, ref) do nothing;
  end if;
  return new;
end $$;
revoke execute on function trg_join_request_email() from public, anon, authenticated;

drop trigger if exists member_link_requests_email on member_link_requests;
create trigger member_link_requests_email after insert or update of status on member_link_requests
  for each row execute function trg_join_request_email();

-- The welcome e-mail doubles as the approval notice.
create or replace function trg_welcome_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.user_id is null and new.user_id is not null then
    perform queue_email(new.id, 'welcome', 'welcome',
      'আপনার সদস্যপদ অনুমোদিত হয়েছে — আলিফ ছাত্রাবাস',
      'আলহামদুলিল্লাহ! আপনার সদস্যপদ <b>অনুমোদিত</b> হয়েছে, অ্যাকাউন্ট এখন মেসের খাতার সঙ্গে যুক্ত। ✅'
      || '<br><br>এখন থেকে নিজের মিল, জমা, ব্যালেন্স, বাজার ও টয়লেট পরিষ্কারের দায়িত্ব দেখতে পারবেন।'
      || '<br>প্রোফাইলে ছবি, মোবাইল ও রক্তের গ্রুপ দিয়ে রাখুন।'
      || '<br><br>কোনো বকেয়া বা জরিমানা হলে এই ইমেইলে জানানো হবে।',
      'ড্যাশবোর্ড খুলুন', '/dashboard');
  end if;
  return new;
end $$;
revoke execute on function trg_welcome_email() from public, anon, authenticated;
