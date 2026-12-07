-- Hometown Match: what each role may do, plus organizer invitations to businesses.
-- Run AFTER schema.sql, alerts.sql and roles.sql (and again after any re-run of schema.sql).
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.
--
--   Organizer: posts fundraisers, season sponsorships and needs; invites businesses.
--   Business:  pledges to opportunities; cannot post.
--   Family:    asks to join an organization and signs up for volunteer jobs.

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;
grant execute on function public.my_role() to authenticated;

-- Only organizers post, and only fundraising (no business offers).
drop policy if exists "post listings" on public.listings;
create policy "post listings" on public.listings for insert to authenticated
  with check (owner = auth.uid() and public.my_role() = 'organizer' and kind in ('event','season','need'));

-- Only businesses pledge.
drop policy if exists "make pledges" on public.pledges;
create policy "make pledges" on public.pledges for insert to authenticated
  with check (owner = auth.uid() and public.my_role() = 'business');

-- Only families ask to join an organization.
drop policy if exists "ask to join" on public.memberships;
create policy "ask to join" on public.memberships for insert to authenticated
  with check (member = auth.uid() and status = 'pending' and org_owner <> auth.uid() and public.my_role() = 'family');

alter table public.alert_log add column if not exists channel text not null default 'email';

-- Businesses choose whether organizers can find and invite them.
alter table public.business_prefs add column if not exists listed boolean not null default true;

-- A display name for each person, taken from the sign-up form.
alter table public.profiles add column if not exists name text check (char_length(name) <= 80);
create or replace function public.profile_from_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data->>'role' in ('organizer','business','family') then
    insert into public.profiles (id, role, name)
    values (new.id, new.raw_user_meta_data->>'role', nullif(left(trim(new.raw_user_meta_data->>'name'), 80), ''))
    on conflict (id) do nothing;
  end if;
  return new;
exception when others then
  return new;
end $$;

-- Directory of every business account for organizers (no email or phone).
-- Businesses that untick "Let organizers find my business" in Get alerts are left out.
drop function if exists public.business_directory();
create or replace function public.business_directory()
returns table (id uuid, org text, town text, cats text[], tagline text, usual_gift text)
language sql stable security definer set search_path = public as $$
  select pr.id,
         coalesce(p.org, pr.name, split_part(u.email, '@', 1)),
         coalesce(p.town, ''), coalesce(p.cats, '{}'), p.tagline, p.usual_gift
    from profiles pr
    join auth.users u on u.id = pr.id
    left join business_prefs p on p.owner = pr.id
   where pr.role = 'business' and coalesce(p.listed, true) and public.my_role() = 'organizer'
   order by 2
   limit 500;
$$;
revoke all on function public.business_directory() from public, anon;
grant execute on function public.business_directory() to authenticated;

-- Invitations from an organizer to a business for one opportunity.
create table if not exists public.invitations (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  business    uuid not null references auth.users(id) on delete cascade,
  invited_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note        text check (char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  unique (listing_id, business)
);
alter table public.invitations enable row level security;
drop policy if exists "see invitations"    on public.invitations;
drop policy if exists "send invitations"   on public.invitations;
drop policy if exists "remove invitations" on public.invitations;
create policy "see invitations"    on public.invitations for select to authenticated
  using (business = auth.uid() or invited_by = auth.uid());
create policy "send invitations"   on public.invitations for insert to authenticated
  with check (invited_by = auth.uid() and public.is_listing_owner(listing_id) and public.my_role() = 'organizer');
create policy "remove invitations" on public.invitations for delete to authenticated
  using (invited_by = auth.uid() or business = auth.uid());

-- Email the business when it is invited (uses the Brevo settings from alerts.sql).
create or replace function public.send_invitation_email() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  api_key text; sender text; site text; l record; b record; link text; html text; req bigint;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  select decrypted_secret into site    from vault.decrypted_secrets where name = 'site_url' limit 1;
  if api_key is null or sender is null then return new; end if;
  select * into l from listings where id = new.listing_id;
  select pr.id as owner, coalesce(bp.org, pr.name, split_part(u.email, '@', 1)) as org, coalesce(bp.email, u.email) as email
    into b from profiles pr join auth.users u on u.id = pr.id left join business_prefs bp on bp.owner = pr.id
   where pr.id = new.business;
  if l.id is null or b.owner is null or b.email is null then return new; end if;
  site := coalesce(site, 'https://hometownmatch.org/');
  link := site || '#pledge-' || l.id;
  html := '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">'
    || '<p style="color:#5d6b82;margin:0 0 8px">You have been invited to help</p>'
    || '<h2 style="margin:0 0 4px">' || html_escape(l.title) || '</h2>'
    || '<p style="margin:0 0 12px;font-weight:bold">' || html_escape(l.org) || ' thinks ' || html_escape(b.org) || ' would be a great fit.</p>'
    || case when coalesce(new.note,'') <> '' then '<p style="margin:0 0 12px;padding:10px 12px;background:#f6f8fb;border-radius:8px">"' || html_escape(new.note) || '"</p>' else '' end
    || case when l.event_date is not null then '<p style="margin:0 0 12px">' || to_char(l.event_date, 'FMDay, FMMonth FMDD, YYYY') || ' in ' || html_escape(l.town) || '</p>' else '' end
    || case when coalesce(l.details,'') <> '' then '<p style="margin:0 0 16px">' || html_escape(left(l.details, 400)) || '</p>' else '' end
    || '<p><a href="' || link || '" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Help with one tap</a></p>'
    || '<p style="color:#8a94a6;font-size:12px;margin-top:24px"><b style="color:#0a5cff;font-size:13px">People helping people through fundraising.</b><br>Sent by Hometown Match. You can stop organizers inviting you under "Get alerts" on the site.</p></div>';
  select net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object('sender', jsonb_build_object('name', 'Hometown Match', 'email', sender),
              'to', jsonb_build_array(jsonb_build_object('email', b.email, 'name', b.org)),
              'subject', left(l.org || ' invited you to help: ' || l.title, 150),
              'htmlContent', html,
              'textContent', l.org || ' invited ' || b.org || ' to help with ' || l.title || '. Help with one tap: ' || link)
  ) into req;
  insert into alert_log (listing_id, business, email, request_id, channel) values (l.id, b.owner, b.email, req, 'invite');
  return new;
exception when others then
  raise warning 'Hometown Match invitation email failed: %', sqlerrm;
  return new;
end $$;

drop trigger if exists invitations_email on public.invitations;
create trigger invitations_email after insert on public.invitations
  for each row execute function public.send_invitation_email();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'invitations') then
    alter publication supabase_realtime add table public.invitations;
  end if;
end $$;
