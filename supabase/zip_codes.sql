-- Hometown Match: a ZIP code on organization pages and company profiles, for "search by ZIP and nearby towns".
-- Run any time after org_pages.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

alter table public.org_profiles      add column if not exists zip text check (zip is null or zip ~ '^[0-9]{5}$');
alter table public.business_profiles add column if not exists zip text check (zip is null or zip ~ '^[0-9]{5}$');
