-- =============================================================================
-- 0018 — Accept every Resend key format (they may contain "-"), and say clearly
-- when a test e-mail cannot go because the key is missing.
-- =============================================================================

create or replace function set_email_config(p_api_key text, p_from text, p_site_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if nullif(trim(p_api_key), '') is not null then
    if trim(p_api_key) !~ '^re_[A-Za-z0-9_-]{8,}$' then raise exception 'bad api key'; end if;
    perform vault_put('resend_api_key', trim(p_api_key));
  end if;
  if nullif(trim(p_from), '') is not null then
    if trim(p_from) !~ '^([^<>]+<)?[^@<>\s]+@[^@<>\s]+\.[^@<>\s]+>?$' then raise exception 'bad from'; end if;
    perform vault_put('email_from', trim(p_from));
  end if;
  if nullif(trim(p_site_url), '') is not null then
    if trim(p_site_url) !~ '^https?://[^\s/]+' then raise exception 'bad site url'; end if;
    perform vault_put('site_url', rtrim(trim(p_site_url), '/'));
  end if;
end $$;

create or replace function send_test_email(p_to text) returns void
language plpgsql security definer set search_path = public as $$
declare v_site text;
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'resend_api_key') then raise exception 'no api key'; end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'email_from') then raise exception 'no from'; end if;
  select decrypted_secret into v_site from vault.decrypted_secrets where name = 'site_url';
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (null, trim(p_to), 'test', gen_random_uuid()::text, 'পরীক্ষামূলক ইমেইল — আলিফ ছাত্রাবাস',
    '<div style="font-family:Hind Siliguri,Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e6ebf3;border-radius:16px;overflow:hidden">'
    || '<div style="background:linear-gradient(125deg,#1d4ed8,#2563eb,#06b6d4);color:#fff;padding:20px 24px;font-size:20px;font-weight:700">আলিফ ছাত্রাবাস</div>'
    || '<div style="padding:24px;color:#0f1b3d;font-size:15px;line-height:1.7">ইমেইল ঠিকঠাক কাজ করছে। '
    || 'এখন থেকে জরিমানা, মাস শেষের বকেয়া আর অ্যাকাউন্ট চালু হলে সদস্যরা এমন ইমেইল পাবেন।'
    || case when v_site is not null then '<br><br><a href="' || v_site || '" style="color:#2563eb">' || v_site || '</a>' else '' end
    || '</div></div>');
  perform send_pending_emails(2);
end $$;

-- the two test e-mails queued while no key was set
delete from email_outbox where kind = 'test' and attempts = 0 and sent_at is null;
