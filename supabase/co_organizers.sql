-- Hometown Match: co-organizers. The chair (the organizer account that runs the organization)
-- adds co-organizers by email; co-organizers can manage everything except the team itself.
-- Run LAST, after family_invites.sql, and again after re-running any earlier setup file.
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.co_organizers (
  id          uuid primary key default gen_random_uuid(),
  chair       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  name        text check (char_length(name) <= 80),
  member      uuid references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create unique index if not exists co_organizers_once on public.co_organizers (chair, lower(email));

-- Does the signed-in person manage this chair's organization (as the chair or a co-organizer)?
create or replace function public.manages(p_chair uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_chair = auth.uid()
      or exists (select 1 from co_organizers c where c.chair = p_chair and c.member = auth.uid());
$$;
grant execute on function public.manages(uuid) to authenticated;

alter table public.co_organizers enable row level security;
drop policy if exists "see team"          on public.co_organizers;
drop policy if exists "chair adds"        on public.co_organizers;
drop policy if exists "chair removes or member leaves" on public.co_organizers;
create policy "see team" on public.co_organizers for select to authenticated
  using (chair = auth.uid() or member = auth.uid() or public.manages(chair));
create policy "chair adds" on public.co_organizers for insert to authenticated
  with check (chair = auth.uid() and member is null and public.my_role() = 'organizer'
              and (select count(*) from public.co_organizers c where c.chair = auth.uid()) < 20);
create policy "chair removes or member leaves" on public.co_organizers for delete to authenticated
  using (chair = auth.uid() or member = auth.uid());

-- Ownership checks now include co-organizers.
create or replace function public.is_listing_owner(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from listings where id = l and public.manages(owner));
$$;
create or replace function public.is_pledge_listing_owner(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pledges pl join listings li on li.id = pl.listing_id
                 where pl.id = p and public.manages(li.owner));
$$;

-- Listings: co-organizers post for the chair's organization, and edit or remove its posts.
drop policy if exists "post listings" on public.listings;
create policy "post listings" on public.listings for insert to authenticated
  with check (public.manages(owner) and public.my_role() = 'organizer' and kind in ('event','season','need'));
drop policy if exists "edit own" on public.listings;
create policy "edit own" on public.listings for update to authenticated
  using (public.manages(owner)) with check (public.manages(owner));
drop policy if exists "remove own" on public.listings;
create policy "remove own" on public.listings for delete to authenticated using (public.manages(owner));

-- Families: co-organizers see, approve and remove the organization's families.
drop policy if exists "see memberships" on public.memberships;
create policy "see memberships" on public.memberships for select to authenticated
  using (member = auth.uid() or public.manages(org_owner));
drop policy if exists "decide" on public.memberships;
create policy "decide" on public.memberships for update to authenticated
  using (public.manages(org_owner)) with check (public.manages(org_owner));
drop policy if exists "leave or remove" on public.memberships;
create policy "leave or remove" on public.memberships for delete to authenticated
  using (member = auth.uid() or public.manages(org_owner));

-- Invitations sent for the organization's fundraisers are visible to the whole team.
drop policy if exists "see invitations" on public.invitations;
create policy "see invitations" on public.invitations for select to authenticated
  using (business = auth.uid() or invited_by = auth.uid() or public.is_listing_owner(listing_id));
drop policy if exists "see sent email invites" on public.email_invites;
create policy "see sent email invites" on public.email_invites for select to authenticated
  using (invited_by = auth.uid() or public.is_listing_owner(listing_id));

drop policy if exists "see sent family invites" on public.family_invites;
create policy "see sent family invites" on public.family_invites for select to authenticated using (public.manages(org_owner));
drop policy if exists "send family invites" on public.family_invites;
create policy "send family invites" on public.family_invites for insert to authenticated
  with check (public.manages(org_owner) and claimed_by is null and public.my_role() = 'organizer'
              and (select count(*) from public.family_invites f where f.org_owner = family_invites.org_owner and f.created_at > now() - interval '1 day') < 30);
drop policy if exists "cancel family invites" on public.family_invites;
create policy "cancel family invites" on public.family_invites for delete to authenticated using (public.manages(org_owner) and claimed_by is null);

-- Email the person the chair adds.
create or replace function public.on_co_organizer() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; org_name text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select coalesce((select org from listings where owner = new.chair order by created_at desc limit 1),
                  (select name from profiles where id = new.chair), 'A local organization') into org_name;
  perform public.send_simple_email(new.email, coalesce(new.name, new.email),
    org_name || ' added you as a co-organizer',
    '<p>Hi' || coalesce(' ' || html_escape(new.name), '') || ',</p>'
      || '<p>You''ve been added as a <b>co-organizer</b> for <b>' || html_escape(org_name) || '</b> on Hometown Match. You''ll be able to post and edit fundraisers, accept pledges, approve families and invite businesses.</p>'
      || '<p><a href="' || site || '#signup-organizer" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Join the team</a></p>'
      || '<p style="color:#5d6b82">Sign up (or sign in) as an <b>Organizer</b> with this email address (' || html_escape(new.email) || ') and you''ll be added automatically.</p>',
    null, new.chair, 'co-organizer');
  return new;
end $$;
drop trigger if exists co_organizer_email on public.co_organizers;
create trigger co_organizer_email after insert on public.co_organizers
  for each row execute function public.on_co_organizer();

-- Called by the app when an organizer signs in: joins any team that added its email.
create or replace function public.claim_co_organizer() returns integer
language plpgsql security definer set search_path = public as $$
declare my_email text; n integer;
begin
  if public.my_role() is distinct from 'organizer' then return 0; end if;
  select email into my_email from auth.users where id = auth.uid();
  update co_organizers set member = auth.uid()
   where lower(email) = lower(my_email) and member is null and chair <> auth.uid();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.claim_co_organizer() from public, anon;
grant execute on function public.claim_co_organizer() to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'co_organizers') then
    alter publication supabase_realtime add table public.co_organizers;
  end if;
end $$;
