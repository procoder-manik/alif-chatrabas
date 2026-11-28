-- =============================================================================
-- 0015 — Loading screen setting (Allah's names on/off) and a one-call viewer lookup.
-- =============================================================================

-- Admin/monitor can turn the Allah's-names lines on the loading screen on or off (on by default).
alter table mess_settings add column if not exists show_allah_names boolean not null default true;

drop function if exists public_site_info();
create function public_site_info()
returns table (name_bn text, address_bn text, location_text text, map_url text, logo_path text, numbers jsonb, show_allah_names boolean)
language sql stable security definer set search_path = public as $$
  select s.name_bn, s.address_bn, s.location_text, s.map_url, s.logo_path,
         coalesce((select jsonb_agg(n) from jsonb_array_elements(s.contact_numbers) n
                   where coalesce((n->>'public')::boolean, false) or current_member_id() is not null), '[]'),
         s.show_allah_names
  from mess_settings s where s.id = 1
$$;
grant execute on function public_site_info() to anon, authenticated;

create function set_loader_names(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_top() then raise exception 'only admin'; end if;
  update mess_settings set show_allah_names = coalesce(p_on, true), updated_at = now() where id = 1;
end $$;
revoke execute on function set_loader_names(boolean) from public, anon;
grant execute on function set_loader_names(boolean) to authenticated;

-- Everything the dashboard needs about the signed-in person in one round trip
-- (links the account by e-mail on first visit, same as link_member_by_email()).
create function viewer_context()
returns table (member_id uuid, full_name text, photo_path text, roles text[])
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then return; end if;
  v_id := link_member_by_email();
  if v_id is null then
    return query select null::uuid, null::text, null::text, '{}'::text[];
    return;
  end if;
  return query select m.id, m.full_name, m.photo_path, my_roles() from members m where m.id = v_id;
end $$;
revoke execute on function viewer_context() from public, anon;
grant execute on function viewer_context() to authenticated;
