-- =============================================================================
-- 0017 — Photos, gallery and logo may live on Cloudinary. Such paths are stored as
-- "cld:<image|video>/<public id>" (Cloudinary makes the id random and unguessable);
-- older paths keep pointing at Supabase Storage. NID and bill photos stay private in Supabase.
-- =============================================================================

create or replace function set_my_photo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_path is not null
     and p_path !~ '^cld:image/[A-Za-z0-9_/-]{6,200}$'
     and split_part(p_path, '/', 1) <> current_member_id()::text then
    raise exception 'not your folder';
  end if;
  update members set photo_path = p_path, updated_at = now() where id = current_member_id();
  if not found then raise exception 'no linked member profile'; end if;
end $$;

create or replace function set_site_logo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  if p_path is not null and p_path !~ '^site/' and p_path !~ '^cld:image/[A-Za-z0-9_/-]{6,200}$' then
    raise exception 'wrong folder';
  end if;
  update mess_settings set logo_path = p_path, updated_at = now() where id = 1;
end $$;
