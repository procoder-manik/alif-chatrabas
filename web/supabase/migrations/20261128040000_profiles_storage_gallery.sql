-- =============================================================================
-- 0006 — প্রোফাইল (ছবি, রক্তের গ্রুপ, ঠিকানা, সোশ্যাল), NID, রেজিস্ট্রেশন অনুরোধ, ছবির স্টোরেজ, গ্যালারি
-- =============================================================================

alter table members
  add column blood_group text check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  add column home_address text;   -- e.g. "রংপুর সদর" — shown in the profile popup

-- Members manage their own private row (NID photo, full address); admin sees all.
create policy member_private_self_read on member_private for select to authenticated
  using (member_id = current_member_id());
create policy member_private_self_insert on member_private for insert to authenticated
  with check (member_id = current_member_id());
create policy member_private_self_update on member_private for update to authenticated
  using (member_id = current_member_id()) with check (member_id = current_member_id());

-- Profile self-service: only these columns (name, status, room stay admin-controlled).
drop function if exists update_my_profile(text, text, text, text, text, text, jsonb, text, boolean);
create or replace function update_my_profile(
  p_phone text, p_whatsapp text, p_email text, p_education text, p_institution text, p_bio text,
  p_socials jsonb, p_blood_group text, p_home_address text, p_show_contact_public boolean
) returns void
language plpgsql security definer set search_path = public as $$
begin
  update members set phone = p_phone, whatsapp = p_whatsapp, email = p_email, education = p_education,
         institution = p_institution, bio = p_bio, socials = coalesce(p_socials, '{}'),
         blood_group = p_blood_group, home_address = p_home_address,
         show_contact_public = coalesce(p_show_contact_public, false), updated_at = now()
   where id = current_member_id();
  if not found then raise exception 'no linked member profile'; end if;
end $$;

create or replace function set_my_photo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_path is not null and split_part(p_path, '/', 1) <> current_member_id()::text then
    raise exception 'not your folder';
  end if;
  update members set photo_path = p_path, updated_at = now() where id = current_member_id();
  if not found then raise exception 'no linked member profile'; end if;
end $$;

revoke execute on function update_my_profile(text, text, text, text, text, text, jsonb, text, text, boolean), set_my_photo(text) from public, anon;
grant execute on function update_my_profile(text, text, text, text, text, text, jsonb, text, text, boolean), set_my_photo(text) to authenticated;

-- Public card data: contact details, address and blood group only if the member allows it.
drop function public_member_cards();
create function public_member_cards()
returns table (id uuid, full_name text, full_name_bn text, member_type member_type, status member_status,
               photo_path text, education text, institution text, bio text, socials jsonb, display_order int,
               joined_on date, left_on date, phone text, whatsapp text, email text, blood_group text, home_address text,
               current_roles text[], is_current_meal_manager boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, m.full_name_bn, m.member_type, m.status, m.photo_path,
         m.education, m.institution, m.bio, m.socials, m.display_order, m.joined_on, m.left_on,
         case when m.show_contact_public then m.phone end,
         case when m.show_contact_public then m.whatsapp end,
         case when m.show_contact_public then m.email end,
         case when m.show_contact_public then m.blood_group end,
         case when m.show_contact_public then m.home_address end,
         (select array_agg(ra.role order by ra.role) from role_assignments ra
           where ra.member_id = m.id and ra.role <> 'admin'
             and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)),
         exists (select 1 from billing_periods bp where bp.meal_manager_id = m.id
                 and current_date between bp.starts_on and bp.ends_on)
  from members m
  order by m.display_order
$$;
grant execute on function public_member_cards() to anon, authenticated;

-- Same list with everything, for signed-in members of the mess.
create function member_directory()
returns table (id uuid, full_name text, member_type member_type, status member_status, photo_path text,
               education text, institution text, bio text, socials jsonb, display_order int, joined_on date, left_on date,
               phone text, whatsapp text, email text, blood_group text, home_address text,
               current_roles text[], is_current_meal_manager boolean, is_admin boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, m.member_type, m.status, m.photo_path, m.education, m.institution, m.bio, m.socials,
         m.display_order, m.joined_on, m.left_on, m.phone, m.whatsapp, m.email, m.blood_group, m.home_address,
         (select array_agg(ra.role order by ra.role) from role_assignments ra
           where ra.member_id = m.id and ra.role <> 'admin'
             and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date)),
         exists (select 1 from billing_periods bp where bp.meal_manager_id = m.id
                 and current_date between bp.starts_on and bp.ends_on),
         exists (select 1 from role_assignments ra where ra.member_id = m.id and ra.role = 'admin'
                 and ra.starts_on <= current_date and (ra.ends_on is null or ra.ends_on >= current_date))
  from members m
  where current_member_id() is not null
  order by m.display_order
$$;
revoke execute on function member_directory() from public, anon;
grant execute on function member_directory() to authenticated;

-- ---------------------------------------------------------------------------
-- Registration: a new login says "this profile is me"; an admin approves.
-- ---------------------------------------------------------------------------
create table member_link_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  member_id   uuid not null references members(id) on delete cascade,
  email       text,
  note        text,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by  uuid references members(id),
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index member_link_one_pending on member_link_requests (user_id) where status = 'pending';
alter table member_link_requests enable row level security;
create policy link_req_own_read on member_link_requests for select to authenticated using (user_id = auth.uid() or is_admin());
create policy link_req_admin on member_link_requests for update to authenticated using (is_admin()) with check (is_admin());

create or replace function unlinked_members()
returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name from members m
  where m.user_id is null and m.status = 'active' and auth.uid() is not null
  order by m.display_order
$$;

create or replace function request_member_link(p_member uuid, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'already linked'; end if;
  if not exists (select 1 from members where id = p_member and user_id is null) then raise exception 'profile already taken'; end if;
  update member_link_requests set status = 'rejected', decided_at = now() where user_id = auth.uid() and status = 'pending';
  insert into member_link_requests (user_id, member_id, email, note)
  values (auth.uid(), p_member, (select email from auth.users where id = auth.uid()), p_note);
end $$;

create or replace function decide_member_link(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare r member_link_requests;
begin
  if not is_admin() then raise exception 'only admin'; end if;
  select * into r from member_link_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'request not found'; end if;
  if p_approve then
    update members set user_id = r.user_id, email = coalesce(email, r.email), updated_at = now()
     where id = r.member_id and user_id is null;
    if not found then raise exception 'profile already linked'; end if;
  end if;
  update member_link_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = current_member_id(), decided_at = now()
   where id = p_request;
end $$;

revoke execute on function unlinked_members(), request_member_link(uuid, text), decide_member_link(uuid, boolean) from public, anon;
grant execute on function unlinked_members(), request_member_link(uuid, text), decide_member_link(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: avatars (public), nid (private), gallery (public)
-- Files go in a folder named after the owner: avatars/<member_id>/..., nid/<member_id>/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('nid', 'nid', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('gallery', 'gallery', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4'])
on conflict (id) do nothing;

create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_own_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.current_member_id()::text);
create policy avatars_own_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.current_member_id()::text);
create policy avatars_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = public.current_member_id()::text or public.is_admin()));

create policy nid_own_read on storage.objects for select to authenticated
  using (bucket_id = 'nid' and ((storage.foldername(name))[1] = public.current_member_id()::text or public.is_admin()));
create policy nid_own_write on storage.objects for insert to authenticated
  with check (bucket_id = 'nid' and (storage.foldername(name))[1] = public.current_member_id()::text);
create policy nid_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'nid' and ((storage.foldername(name))[1] = public.current_member_id()::text or public.is_admin()));

create policy gallery_read on storage.objects for select using (bucket_id = 'gallery');
create policy gallery_staff_write on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and (public.is_admin() or public.has_role('monitor')));
create policy gallery_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and (public.is_admin() or public.has_role('monitor')));

-- Gallery list for the public site (published albums with their photo count and cover)
create function public_gallery_albums()
returns table (id uuid, title text, category text, event_date date, description text, cover_path text, media_count bigint)
language sql stable security definer set search_path = public as $$
  select a.id, a.title, a.category, a.event_date, a.description,
         coalesce(a.cover_path, (select gm.path from gallery_media gm where gm.album_id = a.id and gm.kind = 'image' order by gm.sort_order, gm.created_at limit 1)),
         (select count(*) from gallery_media gm where gm.album_id = a.id)
  from gallery_albums a
  where a.is_public
  order by a.event_date desc nulls last, a.created_at desc
$$;
grant execute on function public_gallery_albums() to anon, authenticated;
