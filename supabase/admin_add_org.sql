-- Hometown Match: admins quick-add an organization (Admin > People & organizations > Organizations > Quick add).
-- Run AFTER multi_org.sql, admin_invites.sql and organizer_approval.sql. Safe to run again.
--   No email:            the organization is created under the admin's own account (the admin chairs it).
--   Email of an organizer: it is created in that organizer's account (they chair it) and they are emailed.
--   Email with no account yet: they get the usual organizer invitation, naming this organization.
create or replace function public.admin_add_org(p_name text, p_email text default null) returns text
language plpgsql security definer set search_path = public as $$
declare nm text := left(trim(coalesce(p_name, '')), 80); em text := lower(nullif(trim(coalesce(p_email, '')), ''));
        u uuid; r text; site text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if nm = '' then raise exception 'Enter the organization''s name'; end if;
  if exists (select 1 from organizations where lower(name) = lower(nm))
     or exists (select 1 from org_profiles where lower(name) = lower(nm)) then
    raise exception 'There is already an organization named "%"', nm;
  end if;
  if em is null then
    insert into organizations (name, created_by) values (nm, auth.uid());
    return 'added';
  end if;
  if em !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That email address doesn''t look right'; end if;
  select id into u from auth.users where lower(email) = em;
  if u is null then
    if exists (select 1 from organizer_invites where lower(email) = em and claimed_by is null) then
      raise exception 'That email already has an open invitation (see Invites)';
    end if;
    insert into organizer_invites (email, org, invited_by) values (em, nm, auth.uid());
    return 'invited';
  end if;
  select role into r from profiles where id = u;
  if r is distinct from 'organizer' then raise exception 'That account is a % account, not an organizer', coalesce(r, 'no-type'); end if;
  insert into organizations (name, created_by) values (nm, u);
  site := coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'site_url' limit 1), 'https://hometownmatch.org/');
  if right(site, 1) <> '/' then site := site || '/'; end if;
  perform public.send_simple_email(em, (select name from profiles where id = u), nm || ' was added to your Hometown Match account',
    '<p><b>' || html_escape(nm) || '</b> was added to your Hometown Match account. Open your dashboard and use the organization switcher to post fundraisers for it.</p>'
    || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">Open your dashboard</a></p>',
    null, u, 'org-added');
  return 'added for ' || em;
end $$;
revoke all on function public.admin_add_org(text, text) from public, anon;
grant execute on function public.admin_add_org(text, text) to authenticated;
