-- Hometown Match: the admin page's People list (every account, grouped by type) and changing an account's type.
-- Run AFTER organizer_org.sql. Supabase > SQL Editor > New query > paste > Run. Safe to run again.

drop function if exists public.admin_users();
create or replace function public.admin_users()
returns table (id uuid, email text, name text, role text, approval text, is_admin boolean,
               orgs text, signed_up timestamptz, last_sign_in timestamptz, confirmed boolean, invite text)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, coalesce(p.name, bp.name, pr.org), p.role, a.status,
         exists (select 1 from site_admins s where s.user_id = u.id),
         case p.role
           when 'organizer' then nullif(concat_ws(' · ',
             (select string_agg(distinct x.n, ' · ') from (
                select coalesce(public.org_display_name(u.id), null) n where exists (select 1 from listings l where l.owner = u.id) or exists (select 1 from org_profiles op where op.owner = u.id)
                union select g.name from organizations g where g.created_by = u.id) x where x.n is not null),
             (select string_agg(distinct public.org_display_name(c.chair) || ' (co-organizer)', ' · ') from co_organizers c where c.member = u.id)), '')
           when 'business' then coalesce(bp.name, pr.org)
           when 'family' then (select string_agg(public.org_display_name(m.org_owner) || case when m.status = 'approved' then '' else ' (' || m.status || ')' end, ' · ')
                                 from memberships m where m.member = u.id)
         end,
         u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
         (select case when i.claimed_by is null then 'invited as organizer' || coalesce(' for ' || i.org, '') else 'joined from organizer invite' end
            from organizer_invites i where lower(i.email) = lower(u.email) limit 1)
    from auth.users u
    left join profiles p on p.id = u.id
    left join organizer_approvals a on a.user_id = u.id
    left join business_profiles bp on bp.owner = u.id
    left join business_prefs pr on pr.owner = u.id
   where public.is_admin()
   order by u.created_at desc
   limit 2000;
$$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;

-- Change an account's type (organizer, business or family). Admins only.
-- Turning someone into an organizer approves them and connects any organizer invite for their email.
create or replace function public.admin_set_role(p_user uuid, p_role text) returns boolean
language plpgsql security definer set search_path = public as $$
declare inv record; em text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_role not in ('organizer', 'business', 'family') then raise exception 'Unknown type %', p_role; end if;
  insert into profiles (id, role) values (p_user, p_role) on conflict (id) do update set role = excluded.role;
  if p_role = 'organizer' then
    insert into organizer_approvals (user_id, status, decided_by) values (p_user, 'approved', auth.uid())
      on conflict (user_id) do update set status = 'approved', decided_by = auth.uid();
    select email into em from auth.users where id = p_user;
    select * into inv from organizer_invites where lower(email) = lower(em) and claimed_by is null limit 1;
    if found then
      update organizer_invites set claimed_by = p_user where id = inv.id;
      if nullif(trim(inv.org), '') is not null and not exists (select 1 from organizations where created_by = p_user and lower(name) = lower(trim(inv.org))) then
        insert into organizations (created_by, name) values (p_user, left(trim(inv.org), 80));
      end if;
    end if;
  end if;
  return true;
end $$;
revoke all on function public.admin_set_role(uuid, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;

-- Admin: fix the name shown for an account (sign-up name and profile).
create or replace function public.admin_set_user_name(p_user uuid, p_name text) returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare n text := nullif(trim(p_name), '');
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if n is null or length(n) > 80 then raise exception 'Enter a name up to 80 characters'; end if;
  update auth.users set raw_user_meta_data = jsonb_set(coalesce(raw_user_meta_data, '{}'), '{name}', to_jsonb(n)) where id = p_user;
  update profiles set name = n where id = p_user;
  return found;
end $$;
revoke all on function public.admin_set_user_name(uuid, text) from public, anon;
grant execute on function public.admin_set_user_name(uuid, text) to authenticated;
