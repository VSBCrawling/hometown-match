-- Hometown Match: site admins can hide (suspend) or permanently remove an account or an organization.
-- Run AFTER admin_users.sql and multi_org.sql. Safe to run again.
--   Hide: the account or organization and everything it posted disappear from the site, and it can't post, pledge,
--         sign up or ask to join. Nothing is deleted; Restore brings it all back.
--   Remove: deletes the account (and everything it owns) or the organization (its page, fundraisers, team and families).

create table if not exists public.hidden_accounts (
  id        uuid primary key,                 -- a user id, or an organization id (a fundraiser's owner)
  kind      text not null check (kind in ('account', 'organization')),
  name      text,
  reason    text check (char_length(reason) <= 300),
  hidden_by uuid default auth.uid(),
  hidden_at timestamptz not null default now()
);
alter table public.hidden_accounts enable row level security;
drop policy if exists "admins see hidden" on public.hidden_accounts;
create policy "admins see hidden" on public.hidden_accounts for select to authenticated using (public.is_admin());

-- Hidden if the id itself is hidden, or it's an organization whose creator's account is hidden.
create or replace function public.is_hidden(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is not null and exists (
    select 1 from hidden_accounts h
     where h.id = p or h.id = (select o.created_by from organizations o where o.id = p))
$$;
grant execute on function public.is_hidden(uuid) to anon, authenticated;

-- Restrictive policies are added on top of the existing ones (both must pass).
do $$
declare r record;
begin
  for r in select * from (values
    ('listings',          'hidden: read',  'select', 'not public.is_hidden(owner) or public.is_admin() or public.manages(owner)', null),
    ('org_profiles',      'hidden: read',  'select', 'not public.is_hidden(owner) or public.is_admin() or public.manages(owner)', null),
    ('business_profiles', 'hidden: read',  'select', 'not public.is_hidden(owner) or public.is_admin() or owner = auth.uid()', null),
    ('pledges',           'hidden: read',  'select', 'not public.is_hidden(owner) or public.is_admin() or owner = auth.uid() or public.is_listing_owner(listing_id)', null),
    ('listings',          'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid()) and not public.is_hidden(owner)'),
    ('pledges',           'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())'),
    ('signups',           'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())'),
    ('memberships',       'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())'),
    ('org_profiles',      'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())'),
    ('business_profiles', 'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())'),
    ('invitations',       'hidden: post',  'insert', null, 'not public.is_hidden(auth.uid())')
  ) as t(tbl, pol, cmd, q, w) loop
    execute format('drop policy if exists %I on public.%I', r.pol, r.tbl);
    if r.cmd = 'select' then
      execute format('create policy %I on public.%I as restrictive for select to anon, authenticated using (%s)', r.pol, r.tbl, r.q);
    else
      execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (%s)', r.pol, r.tbl, r.w);
    end if;
  end loop;
end $$;

-- Hidden businesses don't show up when organizers look for businesses to invite.
do $$
declare src text;
begin
  src := pg_get_functiondef('public.business_directory()'::regprocedure);
  if src not like '%is_hidden%' then
    src := replace(src, 'where pr.role = ''business''', 'where pr.role = ''business'' and not public.is_hidden(pr.id)');
    execute src;
  end if;
end $$;

create or replace function public.admin_hide(p_id uuid, p_kind text, p_name text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_id = auth.uid() then raise exception 'You can''t hide your own account'; end if;
  insert into hidden_accounts (id, kind, name, reason) values (p_id, p_kind, left(p_name, 120), left(nullif(trim(p_reason), ''), 300))
    on conflict (id) do update set reason = excluded.reason, hidden_at = now(), hidden_by = auth.uid();
end $$;

create or replace function public.admin_unhide(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  delete from hidden_accounts where id = p_id;
end $$;

-- Permanently delete an account and everything it owns. Emails the admins a record.
create or replace function public.admin_remove_account(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare em text; nm text; r text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'You can''t remove your own account here'; end if;
  select u.email, p.name, p.role into em, nm, r from auth.users u left join public.profiles p on p.id = u.id where u.id = p_user;
  if em is null then raise exception 'That account no longer exists'; end if;
  -- organizations this person created go with them (each one's page, fundraisers and team)
  delete from public.organizations where created_by = p_user;
  delete from auth.users where id = p_user;
  delete from public.hidden_accounts where id = p_user;
  perform public.email_admins('Account removed: ' || coalesce(nm, em),
    '<p>The ' || coalesce(r, '') || ' account <b>' || html_escape(coalesce(nm, em)) || '</b> (' || html_escape(em) || ') was permanently removed from Hometown Match by '
      || html_escape(coalesce((select email from auth.users where id = auth.uid()), 'an admin')) || '.</p>', 'admin-removed');
end $$;

-- Permanently delete an organization: its page, fundraisers, team and families. The chair's account stays.
create or replace function public.admin_remove_org(p_owner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  nm := coalesce(public.org_display_name(p_owner), 'an organization');
  if exists (select 1 from organizations where id = p_owner) then
    delete from organizations where id = p_owner;   -- its trigger clears the page, fundraisers, team and families
  else
    perform public.remove_org_data(p_owner);        -- an organization run straight from the chair's account
  end if;
  delete from hidden_accounts where id = p_owner;
  perform public.email_admins('Organization removed: ' || nm,
    '<p>The organization <b>' || html_escape(nm) || '</b> (its page, fundraisers, team and families) was permanently removed from Hometown Match by '
      || html_escape(coalesce((select email from auth.users where id = auth.uid()), 'an admin')) || '.</p>', 'admin-removed');
end $$;

revoke all on function public.admin_hide(uuid, text, text, text), public.admin_unhide(uuid),
  public.admin_remove_account(uuid), public.admin_remove_org(uuid) from public, anon;
grant execute on function public.admin_hide(uuid, text, text, text), public.admin_unhide(uuid),
  public.admin_remove_account(uuid), public.admin_remove_org(uuid) to authenticated;
