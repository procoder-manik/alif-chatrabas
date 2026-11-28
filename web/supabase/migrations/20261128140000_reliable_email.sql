-- =============================================================================
-- 0016 — Reliable e-mail: Resend's answer is checked, failures retried with back-off,
-- the key is entered from the website (stored only in Vault), test e-mail and a log.
-- =============================================================================

alter table email_outbox
  add column if not exists attempts     smallint not null default 0,
  add column if not exists next_try_at  timestamptz not null default now(),
  add column if not exists confirmed_at timestamptz,   -- Resend answered 2xx
  add column if not exists failed_at    timestamptz;   -- gave up after 5 tries
create index if not exists email_outbox_pending_idx on email_outbox (next_try_at) where sent_at is null and failed_at is null;

-- Read pg_net's answers for e-mails handed over earlier; retry the ones Resend refused.
create or replace function check_email_results() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare e email_outbox; v_status int; v_err text; v_body text; v_found boolean;
begin
  for e in select * from email_outbox
           where request_id is not null and confirmed_at is null and failed_at is null
           for update skip locked loop
    select status_code, error_msg, left(content::text, 300), true
      into v_status, v_err, v_body, v_found
      from net._http_response where id = e.request_id;
    if v_found is null then
      -- no answer yet; if none after 30 minutes the answer is lost — send again
      if e.sent_at > now() - interval '30 minutes' then continue; end if;
      v_err := 'উত্তর পাওয়া যায়নি';
    end if;
    if v_status between 200 and 299 then
      update email_outbox set confirmed_at = now(), error = null where id = e.id;
    else
      v_err := coalesce(v_err, v_status || ' ' || coalesce(v_body, ''));
      if e.attempts >= 5 then
        update email_outbox set failed_at = now(), error = v_err where id = e.id;
      else
        update email_outbox set sent_at = null, request_id = null,
               next_try_at = now() + make_interval(mins => 5 * e.attempts), error = v_err where id = e.id;
      end if;
    end if;
    v_found := null; v_status := null; v_err := null; v_body := null;
  end loop;
end $$;
revoke execute on function check_email_results() from public, anon, authenticated;

-- Runs every minute. Two at a time: Resend's free plan allows about 2 requests per second.
create or replace function send_pending_emails(p_limit int default 2) returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare v_key text; v_from text; e email_outbox; n int := 0; v_req bigint;
begin
  perform check_email_results();
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  select decrypted_secret into v_from from vault.decrypted_secrets where name = 'email_from';
  if v_key is null or v_from is null then return 0; end if;
  for e in select * from email_outbox
           where sent_at is null and failed_at is null and next_try_at <= now()
           order by created_at limit p_limit for update skip locked loop
    select net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object('from', v_from, 'to', jsonb_build_array(e.to_email), 'subject', e.subject, 'html', e.body_html),
      timeout_milliseconds := 15000
    ) into v_req;
    update email_outbox set sent_at = now(), request_id = v_req, attempts = attempts + 1 where id = e.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function send_pending_emails(int) from public, anon, authenticated;

select cron.schedule('alif-send-emails', '* * * * *', 'select public.send_pending_emails()');

-- ---------------------------------------------------------------------------
-- Settings from the website (admin / monitor). The key is written to Vault and never read back.
-- ---------------------------------------------------------------------------
create or replace function vault_put(p_name text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from vault.secrets where name = p_name;
  if v_id is null then perform vault.create_secret(p_value, p_name);
  else perform vault.update_secret(v_id, p_value);
  end if;
end $$;
revoke execute on function vault_put(text, text) from public, anon, authenticated;

create or replace function set_email_config(p_api_key text, p_from text, p_site_url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if nullif(trim(p_api_key), '') is not null then
    if trim(p_api_key) !~ '^re_[A-Za-z0-9_]{10,}$' then raise exception 'bad api key'; end if;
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
revoke execute on function set_email_config(text, text, text) from public, anon;
grant execute on function set_email_config(text, text, text) to authenticated;

drop function if exists email_status();
create function email_status()
returns table (configured boolean, key_hint text, email_from text, site_url text, queued bigint, sent_7d bigint, failed_7d bigint)
language sql stable security definer set search_path = public as $$
  with s as (select name, decrypted_secret v from vault.decrypted_secrets where name in ('resend_api_key', 'email_from', 'site_url'))
  select (select v from s where name = 'resend_api_key') is not null and (select v from s where name = 'email_from') is not null,
         (select 're_…' || right(v, 4) from s where name = 'resend_api_key'),
         (select v from s where name = 'email_from'),
         (select v from s where name = 'site_url'),
         (select count(*) from email_outbox where confirmed_at is null and failed_at is null),
         (select count(*) from email_outbox where confirmed_at > now() - interval '7 days'),
         (select count(*) from email_outbox where failed_at > now() - interval '7 days')
  where is_top()
$$;
revoke execute on function email_status() from public, anon;
grant execute on function email_status() to authenticated;

create or replace function email_log(p_limit int default 20)
returns table (id uuid, created_at timestamptz, to_email text, kind text, subject text, state text, attempts smallint, error text)
language sql stable security definer set search_path = public as $$
  select o.id, o.created_at, o.to_email, o.kind, o.subject,
         case when o.confirmed_at is not null then 'sent'
              when o.failed_at is not null then 'failed'
              when o.sent_at is not null then 'sending'
              when o.attempts > 0 then 'retry'
              else 'queued' end,
         o.attempts, o.error
  from email_outbox o where is_top() order by o.created_at desc limit least(greatest(p_limit, 1), 100)
$$;
revoke execute on function email_log(int) from public, anon;
grant execute on function email_log(int) to authenticated;

-- A test e-mail to any address, sent right away (when the key is set).
create or replace function send_test_email(p_to text) returns void
language plpgsql security definer set search_path = public as $$
declare v_site text;
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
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
revoke execute on function send_test_email(text) from public, anon;
grant execute on function send_test_email(text) to authenticated;
