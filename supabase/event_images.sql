-- Hometown Match: a logo or photo for each fundraiser, sponsorship or need.
-- Run any time after schema.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

alter table public.listings add column if not exists image_url text
  check (image_url is null or image_url like 'https://%');

-- Public storage for event images: 3 MB images only, each person uploads into their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-images', 'event-images', true, 3145728, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "event images are public"  on storage.objects;
drop policy if exists "upload own event image"   on storage.objects;
drop policy if exists "replace own event image"  on storage.objects;
drop policy if exists "delete own event image"   on storage.objects;
create policy "event images are public" on storage.objects for select using (bucket_id = 'event-images');
create policy "upload own event image"  on storage.objects for insert to authenticated
  with check (bucket_id = 'event-images' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'organizer');
create policy "replace own event image" on storage.objects for update to authenticated
  using (bucket_id = 'event-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own event image"  on storage.objects for delete to authenticated
  using (bucket_id = 'event-images' and (storage.foldername(name))[1] = auth.uid()::text);
