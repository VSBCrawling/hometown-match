-- Hometown Match: flyers and other documents on a fundraiser (PDFs and images, up to 5 per post).
-- Run any time after event_images.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

alter table public.listings add column if not exists docs jsonb not null default '[]'
  check (jsonb_typeof(docs) = 'array' and jsonb_array_length(docs) <= 5);

-- Public storage: PDFs and images up to 10 MB, each organizer uploads into their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-docs', 'event-docs', true, 10485760, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['application/pdf','image/png','image/jpeg','image/webp'];

drop policy if exists "event docs are public" on storage.objects;
drop policy if exists "upload own event doc"  on storage.objects;
drop policy if exists "delete own event doc"  on storage.objects;
create policy "event docs are public" on storage.objects for select using (bucket_id = 'event-docs');
create policy "upload own event doc"  on storage.objects for insert to authenticated
  with check (bucket_id = 'event-docs' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'organizer');
create policy "delete own event doc"  on storage.objects for delete to authenticated
  using (bucket_id = 'event-docs' and (storage.foldername(name))[1] = auth.uid()::text);
