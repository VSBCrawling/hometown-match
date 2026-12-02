-- Hometown Match: site admins add organizers by email. The person is approved automatically
-- when they sign up (or sign in) as an Organizer with that email.
-- Run after org_pages.sql (and again after re-running organizer_approval.sql).
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.organizer_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  name        text check (char_length(name) <= 80),
  org         text check (char_length(org) <= 80),
  note        text check (char_length(note) <= 500),
  invited_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  claimed_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create unique index if not exists organizer_invites_once on public.organizer_invites (lower(email));

alter table public.organizer_invites enable row level security;
drop policy if exists "admins see organizer invites"    on public.organizer_invites;
drop policy if exists "admins add organizers"           on public.organizer_invites;
drop policy if exists "admins cancel organizer invites" on public.organizer_invites;
create policy "admins see organizer invites" on public.organizer_invites for select to authenticated using (public.is_admin());
create policy "admins add organizers" on public.organizer_invites for insert to authenticated
  with check (public.is_admin() and invited_by = auth.uid() and claimed_by is null);
create policy "admins cancel organizer invites" on public.organizer_invites for delete to authenticated using (public.is_admin());

-- Email the person the admin adds.
create or replace function public.on_organizer_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  perform public.send_simple_email(new.email, coalesce(new.name, new.email),
    'You''re invited to fundraise on Hometown Match',
    '<p>Hi' || coalesce(' ' || html_escape(new.name), '') || ',</p>'
      || '<p>You''ve been invited to run fundraisers' || coalesce(' for <b>' || html_escape(new.org) || '</b>', '')
      || ' on Hometown Match, where local businesses help schools, teams and charities in their town.</p>'
      || coalesce('<p style="border-left:3px solid #0a5cff;padding-left:12px;color:#33415c">' || html_escape(new.note) || '</p>', '')
      || '<p><a href="' || site || '#signup-organizer" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Create your organizer account</a></p>'
      || '<p style="color:#5d6b82">Sign up as an <b>Organizer</b> with this email address (' || html_escape(new.email) || ') and you''ll be approved right away.</p>',
    null, new.invited_by, 'organizer-invite');
  return new;
exception when others then return new;
end $$;
drop trigger if exists organizer_invite_email on public.organizer_invites;
create trigger organizer_invite_email after insert on public.organizer_invites
  for each row execute function public.on_organizer_invite();

-- Called by the app when an organizer signs in: approves them if an admin added their email.
create or replace function public.claim_organizer_invite() returns boolean
language plpgsql security definer set search_path = public as $$
declare my_email text; inv record;
begin
  if public.my_role() is distinct from 'organizer' then return false; end if;
  select email into my_email from auth.users where id = auth.uid();
  select * into inv from organizer_invites where lower(email) = lower(my_email) and claimed_by is null limit 1;
  if not found then return false; end if;
  update organizer_invites set claimed_by = auth.uid() where id = inv.id;
  insert into organizer_approvals (user_id, status, decided_by) values (auth.uid(), 'approved', inv.invited_by)
    on conflict (user_id) do nothing;
  if inv.name is not null then update profiles set name = coalesce(name, inv.name) where id = auth.uid(); end if;
  return true;
end $$;
revoke all on function public.claim_organizer_invite() from public, anon;
grant execute on function public.claim_organizer_invite() to authenticated;

-- Don't ask admins to approve someone they already added.
create or replace function public.on_new_organizer() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; em text;
begin
  if new.role <> 'organizer' or exists (select 1 from organizer_approvals where user_id = new.id) then return new; end if;
  select email into em from auth.users where id = new.id;
  if exists (select 1 from organizer_invites where lower(email) = lower(em)) then return new; end if;
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  perform public.email_admins('New organizer waiting for approval: ' || coalesce(new.name, em),
    '<p><b>' || html_escape(coalesce(new.name, 'A new organizer')) || '</b> (' || html_escape(em) || ') signed up as an organizer on Hometown Match.</p>'
      || '<p><a href="' || site || '#admin" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Approve or decline</a></p>',
    'admin-new-organizer');
  return new;
exception when others then return new;
end $$;
