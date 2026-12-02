-- Hometown Match: each person's role (organizer, business or family/volunteer).
-- Run AFTER schema.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.
--
-- To see everyone's role with their email, run in the SQL Editor:
--   select * from admin.people order by joined desc;

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('organizer','business','family')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "read own profile"   on public.profiles;
drop policy if exists "create own profile" on public.profiles;
drop policy if exists "update own profile" on public.profiles;
create policy "read own profile"   on public.profiles for select to authenticated using (id = auth.uid());
create policy "create own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Save the role chosen on the sign-up form as soon as the account is created.
create or replace function public.profile_from_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data->>'role' in ('organizer','business','family') then
    insert into public.profiles (id, role) values (new.id, new.raw_user_meta_data->>'role')
    on conflict (id) do nothing;
  end if;
  return new;
exception when others then
  return new;   -- never block a sign-up
end $$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
  for each row execute function public.profile_from_signup();

-- A private list for you (not reachable from the app or the public API).
create schema if not exists admin;
revoke all on schema admin from public;
do $$ begin
  execute 'revoke all on schema admin from anon, authenticated';
exception when others then null; end $$;
create or replace view admin.people as
  select u.email, coalesce(p.role, '(not chosen yet)') as role, u.created_at as joined, u.last_sign_in_at as last_sign_in
    from auth.users u left join public.profiles p on p.id = u.id;
