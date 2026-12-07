-- Hometown Match: one organizer login can run several organizations, and switch between them.
-- Each extra organization gets its own id; everything an organization owns (fundraisers, page, families,
-- co-organizers, family invitations) is keyed by that id, exactly like the chair's own account id.
-- Run LAST (after admin_invites.sql and zip_codes.sql), and again after re-running any earlier setup file.
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.organizations (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  created_at  timestamptz not null default now()
);
create index if not exists organizations_by_chair on public.organizations (created_by);

-- The login account that chairs an organization (the account itself for its first organization).
create or replace function public.org_chair(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce((select created_by from organizations where id = p), p);
$$;
grant execute on function public.org_chair(uuid) to authenticated, anon;

-- Is the signed-in person the chair of this organization?
create or replace function public.is_chair(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p = auth.uid() or exists (select 1 from organizations where id = p and created_by = auth.uid());
$$;
grant execute on function public.is_chair(uuid) to authenticated;

-- Manages = chair of it, or a co-organizer on its team.
create or replace function public.manages(p_chair uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_chair(p_chair)
      or exists (select 1 from co_organizers c where c.chair = p_chair and c.member = auth.uid());
$$;
grant execute on function public.manages(uuid) to authenticated;

-- An organization can post when its chair is an approved organizer.
create or replace function public.is_approved_organizer(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organizer_approvals where user_id = public.org_chair(p) and status = 'approved');
$$;
grant execute on function public.is_approved_organizer(uuid) to authenticated;

create or replace function public.org_display_name(p_owner uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from org_profiles where owner = p_owner),
                  (select name from organizations where id = p_owner),
                  (select org from listings where owner = p_owner order by created_at desc limit 1),
                  (select name from profiles where id = p_owner));
$$;
revoke all on function public.org_display_name(uuid) from public, anon;

alter table public.organizations enable row level security;
drop policy if exists "read organizations"   on public.organizations;
drop policy if exists "create organization"  on public.organizations;
drop policy if exists "rename organization"  on public.organizations;
drop policy if exists "remove organization"  on public.organizations;
create policy "read organizations"  on public.organizations for select using (true);
create policy "create organization" on public.organizations for insert to authenticated
  with check (created_by = auth.uid() and public.my_role() = 'organizer' and public.is_approved_organizer(auth.uid())
              and (select count(*) from public.organizations o where o.created_by = auth.uid()) < 10);
create policy "rename organization" on public.organizations for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy "remove organization" on public.organizations for delete to authenticated using (created_by = auth.uid());

-- Organization ids are no longer always login accounts, so these columns stop pointing at auth.users.
alter table public.listings       drop constraint if exists listings_owner_fkey;
alter table public.org_profiles   drop constraint if exists org_profiles_owner_fkey;
alter table public.memberships    drop constraint if exists memberships_org_owner_fkey;
alter table public.co_organizers  drop constraint if exists co_organizers_chair_fkey;
alter table public.family_invites drop constraint if exists family_invites_org_owner_fkey;

-- Clean up when an organization (or a whole organizer account) is removed.
create or replace function public.remove_org_data(p uuid) returns void
language sql security definer set search_path = public as $$
  delete from listings       where owner = p;
  delete from org_profiles   where owner = p;
  delete from memberships    where org_owner = p;
  delete from co_organizers  where chair = p;
  delete from family_invites where org_owner = p;
$$;
revoke all on function public.remove_org_data(uuid) from public, anon, authenticated;
create or replace function public.on_organization_removed() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.remove_org_data(old.id); return old; end $$;
drop trigger if exists organization_removed on public.organizations;
create trigger organization_removed after delete on public.organizations
  for each row execute function public.on_organization_removed();
create or replace function public.on_account_removed() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.remove_org_data(old.id); return old; end $$;
drop trigger if exists hm_account_removed on auth.users;
create trigger hm_account_removed after delete on auth.users
  for each row execute function public.on_account_removed();

-- The chair of each organization manages its team (co-organizers stay per organization).
drop policy if exists "chair adds" on public.co_organizers;
create policy "chair adds" on public.co_organizers for insert to authenticated
  with check (public.is_chair(chair) and member is null and public.my_role() = 'organizer'
              and (select count(*) from public.co_organizers c where c.chair = co_organizers.chair) < 20);
drop policy if exists "chair removes or member leaves" on public.co_organizers;
create policy "chair removes or member leaves" on public.co_organizers for delete to authenticated
  using (public.is_chair(chair) or member = auth.uid());
drop policy if exists "remove org page" on public.org_profiles;
create policy "remove org page" on public.org_profiles for delete to authenticated using (public.is_chair(owner));

-- Emails for an organization go to its chair's login email.
create or replace function public.send_simple_email(p_to text, p_name text, p_subject text, p_html text, p_listing uuid, p_who uuid, p_channel text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare api_key text; sender text; req bigint;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  if api_key is null or sender is null or p_to is null then return; end if;
  select net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object('sender', jsonb_build_object('name', 'Hometown Match', 'email', sender),
              'to', jsonb_build_array(jsonb_build_object('email', p_to, 'name', coalesce(p_name, p_to))),
              'subject', left(p_subject, 150),
              'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">' || p_html || '<p style="color:#8a94a6;font-size:12px;margin-top:24px"><b style="color:#0a5cff;font-size:13px">People helping people through fundraising.</b><br>Sent by <a href="https://hometownmatch.org/" style="color:#8a94a6">Hometown Match</a>, where local schools, clubs and teams connect with the businesses and families who support them. You are getting this email because of your account or an invitation on Hometown Match. Questions? Write to hello@hometownmatch.org.</p></div>',
              'textContent', regexp_replace(p_html, '<[^>]+>', ' ', 'g'))
  ) into req;
  insert into alert_log (listing_id, business, email, request_id, channel) values (p_listing, public.org_chair(p_who), p_to, req, p_channel);
exception when others then
  raise warning 'Hometown Match email failed: %', sqlerrm;
end $$;

create or replace function public.on_membership_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; org_email text; org_name text; fam_email text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select u.email into org_email from auth.users u where u.id = public.org_chair(new.org_owner);
  org_name := public.org_display_name(new.org_owner);
  org_name := coalesce(org_name, 'your organization');
  select u.email into fam_email from auth.users u where u.id = new.member;

  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.send_simple_email(org_email, org_name,
      new.family || ' asked to volunteer with ' || org_name,
      '<p><b>' || html_escape(new.family) || '</b> asked to join ' || html_escape(org_name) || ' as a volunteer family'
        || coalesce(' (phone ' || html_escape(new.phone) || ')', '') || '.</p>'
        || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Approve or decline</a></p>',
      null, public.org_chair(new.org_owner), 'family-request');
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('approved','declined') then
    if new.status = 'approved' then
      perform public.send_simple_email(fam_email, new.family,
        'You''re in! ' || org_name || ' approved your family',
        '<p>Hi ' || html_escape(new.family) || ',</p><p>' || html_escape(org_name) || ' approved you as a volunteer family. You can now sign up for volunteer jobs at their events.</p>'
          || '<p><a href="' || site || '#volunteering" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Choose a volunteer job</a></p>',
        null, new.member, 'family-approved');
    else
      perform public.send_simple_email(fam_email, new.family,
        'An update on your request to join ' || org_name,
        '<p>Hi ' || html_escape(new.family) || ',</p><p>' || html_escape(org_name) || ' wasn''t able to approve your request to volunteer. If you think this is a mistake, please contact them directly.</p>',
        null, new.member, 'family-declined');
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;

-- Admins' pending list: also businesses already on the site that were invited and haven't pledged,
-- and the right organizer for organizations made with "New organization".
create or replace function public.admin_pending_invites()
returns table (kind text, name text, email text, org text, detail text, invited_by text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'organizer'::text, i.name, i.email, i.org, null::text, u.email, i.created_at
      from organizer_invites i left join auth.users u on u.id = i.invited_by where i.claimed_by is null
    union all
    select 'co-organizer', c.name, c.email, org_display_name(c.chair), null, u.email, c.created_at
      from co_organizers c left join auth.users u on u.id = org_chair(c.chair) where c.member is null
    union all
    select 'business', e.business_name, e.email, l.org, l.title, u.email, e.created_at
      from email_invites e join listings l on l.id = e.listing_id left join auth.users u on u.id = e.invited_by where e.claimed_by is null
    union all
    select 'business on site', coalesce(bp.name, (select bq.org from business_prefs bq where bq.owner = v.business), b.email), b.email, l.org, l.title, u.email, v.created_at
      from invitations v join listings l on l.id = v.listing_id
      left join business_profiles bp on bp.owner = v.business
      left join auth.users b on b.id = v.business
      left join auth.users u on u.id = v.invited_by
      where not exists (select 1 from pledges p where p.listing_id = v.listing_id and p.owner = v.business)
        and coalesce(l.status, 'open') <> 'done'
    union all
    select 'family', f.family_name, f.email, org_display_name(f.org_owner), null, u.email, f.created_at
      from family_invites f left join auth.users u on u.id = org_chair(f.org_owner) where f.claimed_by is null
    union all
    select 'family request', m.family, u.email, org_display_name(m.org_owner), m.phone, null, m.created_at
      from memberships m left join auth.users u on u.id = m.member where m.status = 'pending'
  ) x
  where public.is_admin()
  order by 7 desc
  limit 500;
$$;
revoke all on function public.admin_pending_invites() from public, anon;
grant execute on function public.admin_pending_invites() to authenticated;
