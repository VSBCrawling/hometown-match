-- Hometown Match: admins add people to an organization (or take them off), from Admin > Hometown users.
--   Co-organizer: can run the organization's fundraisers (account type becomes Organizer, approved).
--   Volunteer family: approved straight away, can sign up for volunteer jobs.
-- Run AFTER multi_org.sql, co_organizers.sql, families.sql and admin_users.sql. Safe to run again.

-- Every organization: each organizer account's own organization plus the extra ones made with "New organization".
-- Only real organizations: an organizer account counts once it has fundraisers, a page, a team or families
-- (not just any organizer login). Same-named duplicates show once: the one in use.
create or replace function public.admin_org_options() returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select id, name from (
    select distinct on (lower(y.name)) y.id, y.name, y.used
      from (select x.id, coalesce(nullif(public.org_display_name(x.id), ''), x.fallback) as name,
                   (select count(*) from listings l where l.owner = x.id) + (select count(*) from co_organizers c where c.chair = x.id)
                   + (select count(*) from memberships m where m.org_owner = x.id) + (select count(*) from org_profiles op where op.owner = x.id) as used,
                   x.extra
              from (select p.id, p.name as fallback, false as extra from profiles p where p.role = 'organizer'
                    union all select g.id, g.name, true from organizations g) x) y
     where public.is_admin() and y.name is not null and (y.extra or y.used > 0)
     order by lower(y.name), y.used desc) z
   order by name;
$$;
revoke all on function public.admin_org_options() from public, anon;
grant execute on function public.admin_org_options() to authenticated;

-- A co-organizer added with their account already linked gets a "you're on the team" email, not a sign-up invite.
create or replace function public.on_co_organizer() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; org_name text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  org_name := coalesce(public.org_display_name(new.chair),
                       (select org from listings where owner = new.chair order by created_at desc limit 1),
                       (select name from profiles where id = new.chair), 'A local organization');
  if new.member is not null then
    perform public.send_simple_email(new.email, coalesce(new.name, new.email),
      'You''re a co-organizer for ' || org_name,
      '<p>Hi' || coalesce(' ' || html_escape(new.name), '') || ',</p>'
        || '<p>You''re now a <b>co-organizer</b> for <b>' || html_escape(org_name) || '</b> on Hometown Match. You can post and edit fundraisers, accept pledges, approve families and invite businesses.</p>'
        || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Open your dashboard</a></p>',
      null, new.chair, 'co-organizer');
    return new;
  end if;
  perform public.send_simple_email(new.email, coalesce(new.name, new.email),
    org_name || ' added you as a co-organizer',
    '<p>Hi' || coalesce(' ' || html_escape(new.name), '') || ',</p>'
      || '<p>You''ve been added as a <b>co-organizer</b> for <b>' || html_escape(org_name) || '</b> on Hometown Match. You''ll be able to post and edit fundraisers, accept pledges, approve families and invite businesses.</p>'
      || '<p><a href="' || site || '#signup-organizer" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Join the team</a></p>'
      || '<p style="color:#5d6b82">Sign up (or sign in) as an <b>Organizer</b> with this email address (' || html_escape(new.email) || ') and you''ll be added automatically.</p>',
    null, new.chair, 'co-organizer');
  return new;
end $$;

-- Admin: add someone to an organization. p_as is 'co-organizer' or 'family'. Returns what was done.
create or replace function public.admin_add_to_org(p_user uuid, p_org uuid, p_as text) returns text
language plpgsql security definer set search_path = public as $$
declare em text; nm text; rl text; org_name text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select u.email, coalesce(p.name, split_part(u.email, '@', 1)), p.role into em, nm, rl
    from auth.users u left join profiles p on p.id = u.id where u.id = p_user;
  if em is null then raise exception 'Account not found'; end if;
  if not exists (select 1 from admin_org_options() o where o.id = p_org) then raise exception 'Organization not found'; end if;
  org_name := coalesce(public.org_display_name(p_org), 'the organization');
  if public.org_chair(p_org) = p_user then raise exception 'They already run %', org_name; end if;
  if p_as = 'co-organizer' then
    if rl is distinct from 'organizer' then perform public.admin_set_role(p_user, 'organizer'); end if;
    if exists (select 1 from co_organizers where chair = p_org and (member = p_user or lower(email) = lower(em))) then
      update co_organizers set member = p_user where chair = p_org and lower(email) = lower(em);
      return 'already';
    end if;
    insert into co_organizers (chair, email, name, member) values (p_org, lower(em), left(nm, 80), p_user);
    return 'co-organizer';
  elsif p_as = 'family' then
    if rl is null then insert into profiles (id, role) values (p_user, 'family') on conflict (id) do update set role = 'family'; end if;
    insert into memberships (org_owner, member, family, status) values (p_org, p_user, left(nm, 60), 'approved')
      on conflict (org_owner, member) do update set status = 'approved';
    return 'family';
  end if;
  raise exception 'Choose co-organizer or family';
end $$;
revoke all on function public.admin_add_to_org(uuid, uuid, text) from public, anon;
grant execute on function public.admin_add_to_org(uuid, uuid, text) to authenticated;

-- Admin: everything this person belongs to (to show and remove).
create or replace function public.admin_user_orgs(p_user uuid) returns table (org uuid, name text, kind text, status text)
language sql stable security definer set search_path = public as $$
  select c.chair, public.org_display_name(c.chair), 'co-organizer', case when c.member is null then 'invited' else 'active' end
    from co_organizers c where public.is_admin() and (c.member = p_user or lower(c.email) = (select lower(email) from auth.users where id = p_user))
  union all
  select m.org_owner, public.org_display_name(m.org_owner), 'family', m.status
    from memberships m where public.is_admin() and m.member = p_user
$$;
revoke all on function public.admin_user_orgs(uuid) from public, anon;
grant execute on function public.admin_user_orgs(uuid) to authenticated;

-- Admin: take someone off an organization.
create or replace function public.admin_remove_from_org(p_user uuid, p_org uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_kind = 'co-organizer' then
    delete from co_organizers where chair = p_org and (member = p_user or lower(email) = (select lower(email) from auth.users where id = p_user));
  else
    delete from memberships where org_owner = p_org and member = p_user;
  end if;
end $$;
revoke all on function public.admin_remove_from_org(uuid, uuid, text) from public, anon;
grant execute on function public.admin_remove_from_org(uuid, uuid, text) to authenticated;
