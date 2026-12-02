-- Hometown Match: organization landing pages and saved sponsorship levels.
-- Run after organizer_approval.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.org_profiles (
  owner          uuid primary key references auth.users(id) on delete cascade,   -- the chair's account
  slug           text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  name           text not null check (char_length(name) between 1 and 80),
  town           text check (char_length(town) <= 60),
  about          text check (char_length(about) <= 1500),
  logo_url       text check (logo_url is null or logo_url like 'https://%'),
  cover_url      text check (cover_url is null or cover_url like 'https://%'),
  contact_email  text check (contact_email is null or (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 120)),
  phone          text check (char_length(phone) <= 40),
  website        text check (website is null or website like 'https://%'),
  facebook       text check (facebook is null or facebook like 'https://%'),
  instagram      text check (instagram is null or instagram like 'https://%'),
  levels         jsonb not null default '[]' check (jsonb_typeof(levels) = 'array' and jsonb_array_length(levels) <= 12),
  updated_at     timestamptz not null default now()
);

alter table public.org_profiles enable row level security;
drop policy if exists "read org pages"   on public.org_profiles;
drop policy if exists "create org page"  on public.org_profiles;
drop policy if exists "edit org page"    on public.org_profiles;
drop policy if exists "remove org page"  on public.org_profiles;
create policy "read org pages"  on public.org_profiles for select using (true);
create policy "create org page" on public.org_profiles for insert to authenticated
  with check (public.manages(owner) and public.my_role() = 'organizer');
create policy "edit org page"   on public.org_profiles for update to authenticated
  using (public.manages(owner)) with check (public.manages(owner));
create policy "remove org page" on public.org_profiles for delete to authenticated using (owner = auth.uid());

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'org_profiles') then
    alter publication supabase_realtime add table public.org_profiles;
  end if;
end $$;
