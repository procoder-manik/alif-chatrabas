-- =============================================================================
-- 0019 — E-mails in the site's own design: textured blue header (same shapes as the
-- site's .tex cards, as an image on Cloudinary), the mess logo and name, a card body,
-- a button, and a footer with address, phone numbers and links.
-- =============================================================================

create or replace function email_html(p_title text, p_body text, p_button_label text default null, p_button_path text default null)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  s mess_settings;
  v_site text;
  v_logo text;
  v_phones text := '';
  n jsonb;
  f constant text := 'font-family:''Hind Siliguri'',''Noto Sans Bengali'',''Segoe UI'',Arial,sans-serif;';
  v_header constant text := 'https://res.cloudinary.com/x5dkvr1z/image/upload/f_jpg,q_88,w_1200/lugwdnwfnkctcieojqru';
begin
  select * into s from mess_settings where id = 1;
  select rtrim(decrypted_secret, '/') into v_site from vault.decrypted_secrets where name = 'site_url';
  v_logo := case
    when s.logo_path like 'cld:image/%' then 'https://res.cloudinary.com/x5dkvr1z/image/upload/f_png,c_fill,w_112,h_112/' || substr(s.logo_path, 11)
    when s.logo_path is not null then 'https://akbtfpewucnncvoodpcq.supabase.co/storage/v1/object/public/gallery/' || s.logo_path
  end;
  for n in select * from jsonb_array_elements(coalesce(s.contact_numbers, '[]')) loop
    if coalesce((n->>'public')::boolean, false) and n->>'number' is not null then
      v_phones := v_phones || '<div style="margin-top:4px">📞 ' || coalesce(n->>'label', '') || ': <a href="tel:'
        || regexp_replace(n->>'number', '[^0-9+]', '', 'g') || '" style="color:#c7d7fe;text-decoration:none">' || (n->>'number') || '</a></div>';
    end if;
  end loop;

  return
  '<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  || '<meta name="color-scheme" content="light"><title>' || p_title || '</title></head>'
  || '<body style="margin:0;padding:0;background:#eef3fb;' || f || '">'
  || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fb;padding:28px 12px"><tr><td align="center">'
  || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px -16px rgba(15,27,61,.25)">'

  -- header: texture image with gradient colour as fallback
  || '<tr><td background="' || v_header || '" bgcolor="#2563eb" style="background:#2563eb url(''' || v_header || ''') center/cover no-repeat;background-image:url(''' || v_header || '''),linear-gradient(125deg,#1d4ed8,#2563eb 40%,#0ea5e9 78%,#22d3ee);background-size:cover;padding:30px 28px">'
  || '<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
  || '<td style="vertical-align:middle;padding-right:14px">'
  || case when v_logo is not null
       then '<img src="' || v_logo || '" width="56" height="56" alt="" style="display:block;border-radius:16px;border:2px solid rgba(255,255,255,.55);background:#fff">'
       else '<div style="width:56px;height:56px;border-radius:16px;background:rgba(255,255,255,.22);border:2px solid rgba(255,255,255,.45);color:#fff;font-size:28px;font-weight:700;line-height:56px;text-align:center">আ</div>'
     end
  || '</td><td style="vertical-align:middle;color:#ffffff">'
  || '<div style="font-size:26px;font-weight:700;line-height:1.2">' || coalesce(s.name_bn, 'আলিফ ছাত্রাবাস') || '</div>'
  || '<div style="font-size:14px;opacity:.85;margin-top:2px">' || coalesce(s.address_bn, 'মির্জাপুর, দিনাজপুর') || '</div>'
  || '</td></tr></table>'
  || '<div style="margin-top:22px;display:inline-block;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:6px 14px;font-size:14px;font-weight:600">' || p_title || '</div>'
  || '</td></tr>'

  -- body
  || '<tr><td style="padding:30px 28px 8px;color:#0f1b3d;font-size:16px;line-height:1.8">' || p_body || '</td></tr>'
  || case when p_button_label is not null and v_site is not null then
       '<tr><td style="padding:14px 28px 30px"><a href="' || v_site || coalesce(p_button_path, '') || '" style="display:inline-block;background:#2563eb;background-image:linear-gradient(135deg,#2563eb,#1d4ed8);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:999px">' || p_button_label || ' →</a></td></tr>'
     else '<tr><td style="padding:0 0 22px"></td></tr>' end

  -- footer
  || '<tr><td bgcolor="#0f1b3d" style="background:#0f1b3d;background-image:linear-gradient(135deg,#0f1b3d,#172554);padding:24px 28px;color:#c7d2e6;font-size:13px;line-height:1.7">'
  || '<div style="color:#ffffff;font-size:15px;font-weight:700">' || coalesce(s.name_bn, 'আলিফ ছাত্রাবাস') || '</div>'
  || '<div>📍 ' || coalesce(s.address_bn, 'মির্জাপুর, দিনাজপুর') || '</div>'
  || v_phones
  || case when v_site is not null then
       '<div style="margin-top:12px"><a href="' || v_site || '" style="color:#7dd3fc;text-decoration:none;font-weight:600">ওয়েবসাইট</a>'
       || ' &nbsp;·&nbsp; <a href="' || v_site || '/dashboard/me" style="color:#7dd3fc;text-decoration:none;font-weight:600">আমার হিসাব</a>'
       || ' &nbsp;·&nbsp; <a href="' || v_site || '/contact" style="color:#7dd3fc;text-decoration:none;font-weight:600">যোগাযোগ</a>'
       || ' &nbsp;·&nbsp; <a href="' || v_site || '/privacy" style="color:#7dd3fc;text-decoration:none;font-weight:600">গোপনীয়তা নীতি</a></div>'
     else '' end
  || '<div style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.12);color:#8a9bbb;font-size:12px">'
  || 'এটি মেসের হিসাব থেকে পাঠানো স্বয়ংক্রিয় ইমেইল — উত্তর দেওয়ার দরকার নেই। কোনো প্রশ্ন থাকলে মেস মনিটর বা মিল ম্যানেজারকে জানান।</div>'
  || '</td></tr></table>'
  || '<div style="color:#8a9bbb;font-size:12px;margin-top:14px">© ' || coalesce(s.name_bn, 'আলিফ ছাত্রাবাস') || '</div>'
  || '</td></tr></table></body></html>';
end $$;
revoke execute on function email_html(text, text, text, text) from public, anon, authenticated;

create or replace function queue_email(p_member uuid, p_kind text, p_ref text, p_subject text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_to text := member_email(p_member); v_name text;
begin
  if v_to is null then return; end if;
  select replace(replace(full_name, '<', ''), '>', '') into v_name from members where id = p_member;
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (p_member, v_to, p_kind, p_ref, p_subject,
    email_html(
      case p_kind when 'fine' then 'জরিমানার নোটিশ' when 'due' then 'মাসের হিসাব ও বকেয়া' when 'welcome' then 'স্বাগতম' else 'নোটিশ' end,
      '<p style="margin:0 0 14px">প্রিয় <b>' || coalesce(v_name, 'সদস্য') || '</b>,</p>' || p_body,
      'আমার হিসাব দেখুন', '/dashboard/me'))
  on conflict (kind, member_id, ref) do nothing;
end $$;
revoke execute on function queue_email(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function send_test_email(p_to text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'resend_api_key') then raise exception 'no api key'; end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'email_from') then raise exception 'no from'; end if;
  insert into email_outbox (member_id, to_email, kind, ref, subject, body_html)
  values (null, trim(p_to), 'test', gen_random_uuid()::text, 'পরীক্ষামূলক ইমেইল — আলিফ ছাত্রাবাস',
    email_html('পরীক্ষামূলক ইমেইল',
      '<p style="margin:0 0 14px">আসসালামু আলাইকুম,</p>'
      || '<p style="margin:0 0 14px">মেসের স্বয়ংক্রিয় ইমেইল ঠিকঠাক কাজ করছে। ✅</p>'
      || '<p style="margin:0">এখন থেকে জরিমানা, মাস শেষের বকেয়া আর অ্যাকাউন্ট চালু হলে সদস্যরা এমন ইমেইল পাবেন।</p>',
      'ওয়েবসাইট খুলুন', ''));
  perform send_pending_emails(2);
end $$;
revoke execute on function send_test_email(text) from public, anon;
grant execute on function send_test_email(text) to authenticated;
