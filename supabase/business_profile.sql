-- Hometown Match: public company profiles for businesses, with logo uploads.
-- Run AFTER permissions.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.business_profiles (
  owner       uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  about       text check (char_length(about) <= 600),
  logo_url    text check (logo_url is null or logo_url like 'https://%'),
  town        text check (char_length(town) <= 60),
  address     text check (char_length(address) <= 160),
  phone       text check (char_length(phone) <= 40),
  website     text check (website is null or website like 'https://%'),
  facebook    text check (facebook is null or facebook like 'https://%'),
  instagram   text check (instagram is null or instagram like 'https://%'),
  hours       text check (char_length(hours) <= 200),
  updated_at  timestamptz not null default now()
);

alter table public.business_profiles enable row level security;
drop policy if exists "read business profiles"   on public.business_profiles;
drop policy if exists "create own profile page"  on public.business_profiles;
drop policy if exists "edit own profile page"    on public.business_profiles;
drop policy if exists "remove own profile page"  on public.business_profiles;
create policy "read business profiles"  on public.business_profiles for select using (true);
create policy "create own profile page" on public.business_profiles for insert to authenticated
  with check (owner = auth.uid() and public.my_role() = 'business');
create policy "edit own profile page"   on public.business_profiles for update to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
create policy "remove own profile page" on public.business_profiles for delete to authenticated using (owner = auth.uid());

-- Organizers' invite list now uses the profile's name, town and logo when there is one.
drop function if exists public.business_directory();
create or replace function public.business_directory()
returns table (id uuid, org text, town text, cats text[], tagline text, usual_gift text, logo_url text)
language sql stable security definer set search_path = public as $$
  select pr.id,
         coalesce(bpf.name, p.org, pr.name, split_part(u.email, '@', 1)),
         coalesce(nullif(bpf.town, ''), p.town, ''), coalesce(p.cats, '{}'), p.tagline, p.usual_gift, bpf.logo_url
    from profiles pr
    join auth.users u on u.id = pr.id
    left join business_prefs p on p.owner = pr.id
    left join business_profiles bpf on bpf.owner = pr.id
   where pr.role = 'business' and coalesce(p.listed, true) and public.my_role() = 'organizer'
   order by 2
   limit 500;
$$;
revoke all on function public.business_directory() from public, anon;
grant execute on function public.business_directory() to authenticated;

-- Logo images: a public folder per business, 2 MB images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "logos are public"        on storage.objects;
drop policy if exists "upload own logo"         on storage.objects;
drop policy if exists "replace own logo"        on storage.objects;
drop policy if exists "delete own logo"         on storage.objects;
create policy "logos are public" on storage.objects for select using (bucket_id = 'logos');
create policy "upload own logo"  on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own logo" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own logo"  on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'business_profiles') then
    alter publication supabase_realtime add table public.business_profiles;
  end if;
end $$;
