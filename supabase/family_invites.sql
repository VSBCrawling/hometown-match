-- Hometown Match: organizers invite families to volunteer, by email.
-- When the family signs up (or signs in) with that email, it is added to the organization, already approved.
-- Run after email_invites.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.family_invites (
  id           uuid primary key default gen_random_uuid(),
  org_owner    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email        text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  family_name  text not null check (char_length(family_name) between 1 and 60),
  note         text check (char_length(note) <= 300),
  claimed_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create unique index if not exists family_invites_once on public.family_invites (org_owner, lower(email));

alter table public.family_invites enable row level security;
drop policy if exists "see sent family invites" on public.family_invites;
drop policy if exists "send family invites"     on public.family_invites;
drop policy if exists "cancel family invites"   on public.family_invites;
create policy "see sent family invites" on public.family_invites for select to authenticated using (org_owner = auth.uid());
create policy "send family invites" on public.family_invites for insert to authenticated
  with check (org_owner = auth.uid() and claimed_by is null and public.my_role() = 'organizer'
              and (select count(*) from public.family_invites f where f.org_owner = auth.uid() and f.created_at > now() - interval '1 day') < 30);
create policy "cancel family invites" on public.family_invites for delete to authenticated using (org_owner = auth.uid() and claimed_by is null);

create or replace function public.on_family_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; org_name text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://vsbcrawling.github.io/hometown-match/');
  select coalesce((select org from listings where owner = new.org_owner order by created_at desc limit 1),
                  (select name from profiles where id = new.org_owner), 'A local organization') into org_name;
  perform public.send_simple_email(new.email, new.family_name,
    org_name || ' invited ' || new.family_name || ' to volunteer',
    '<p>Hi ' || html_escape(new.family_name) || ',</p>'
      || '<p><b>' || html_escape(org_name) || '</b> invited you to volunteer at their fundraisers on Hometown Match.</p>'
      || coalesce('<p style="padding:10px 12px;background:#f6f8fb;border-radius:8px">"' || html_escape(new.note) || '"</p>', '')
      || '<p>Once you join, you can see their upcoming events and sign up for volunteer jobs like selling tickets or setting up.</p>'
      || '<p><a href="' || site || '#signup-family" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Join and volunteer</a></p>'
      || '<p style="color:#5d6b82">Sign up (or sign in) with this email address (' || html_escape(new.email) || ') and you will be added automatically.</p>',
    null, new.org_owner, 'family-invite');
  return new;
end $$;
drop trigger if exists family_invite_send on public.family_invites;
create trigger family_invite_send after insert on public.family_invites
  for each row execute function public.on_family_invite();

-- Called by the app when a family signs in: adds it, approved, to every organization that invited its email.
create or replace function public.claim_family_invites() returns integer
language plpgsql security definer set search_path = public as $$
declare my_email text; n integer := 0; r record;
begin
  if public.my_role() is distinct from 'family' then return 0; end if;
  select email into my_email from auth.users where id = auth.uid();
  for r in select * from family_invites where lower(email) = lower(my_email) and claimed_by is null loop
    insert into memberships (org_owner, member, family, status)
    values (r.org_owner, auth.uid(), coalesce((select name from profiles where id = auth.uid()), r.family_name), 'approved')
    on conflict (org_owner, member) do update set status = 'approved';
    update family_invites set claimed_by = auth.uid() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.claim_family_invites() from public, anon;
grant execute on function public.claim_family_invites() to authenticated;
