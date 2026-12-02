-- Hometown Match: instant email alerts for local businesses.
-- Run this AFTER schema.sql: Supabase > SQL Editor > New query > paste > Run.
-- Then store your Brevo key and sender address with the 3 lines in README.md ("Email alerts").
-- Safe to run again.

create extension if not exists pg_net;

-- What each business wants to hear about, and its "usual gift" for one-tap pledges.
create table if not exists public.business_prefs (
  owner        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  org          text not null check (char_length(org) between 1 and 80),
  email        text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  town         text not null default '' check (char_length(town) <= 60),   -- '' means any town
  cats         text[] not null default '{}',
  usual_gift   text check (char_length(usual_gift) <= 300),
  usual_value  numeric check (usual_value >= 0),
  contact      text check (char_length(contact) <= 120),
  tagline      text check (char_length(tagline) <= 90),
  website      text check (website is null or website = '' or website like 'https://%'),
  alerts       boolean not null default true,
  updated_at   timestamptz not null default now()
);

alter table public.business_prefs enable row level security;
drop policy if exists "own prefs read"   on public.business_prefs;
drop policy if exists "own prefs write"  on public.business_prefs;
drop policy if exists "own prefs update" on public.business_prefs;
drop policy if exists "own prefs delete" on public.business_prefs;
create policy "own prefs read"   on public.business_prefs for select to authenticated using (owner = auth.uid());
create policy "own prefs write"  on public.business_prefs for insert to authenticated with check (owner = auth.uid());
create policy "own prefs update" on public.business_prefs for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "own prefs delete" on public.business_prefs for delete to authenticated using (owner = auth.uid());

-- A record of every alert sent (Table Editor > alert_log). Nobody can read it from the app.
create table if not exists public.alert_log (
  id          bigint generated always as identity primary key,
  listing_id  uuid references public.listings(id) on delete cascade,
  business    uuid references auth.users(id) on delete cascade,
  email       text,
  request_id  bigint,
  created_at  timestamptz not null default now()
);
alter table public.alert_log enable row level security;

create or replace function public.html_escape(t text) returns text
language sql immutable as $$
  select replace(replace(replace(replace(replace(coalesce(t,''),'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),'''','&#39;');
$$;

-- Sends one email per matching business when a fundraiser, sponsorship or need is posted.
create or replace function public.send_business_alerts() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  api_key  text;
  sender   text;
  site     text;
  b        record;
  link     text;
  what     text;
  subject  text;
  html     text;
  req      bigint;
  sent     int := 0;
begin
  if new.kind not in ('event','season','need') then return new; end if;

  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  select decrypted_secret into site    from vault.decrypted_secrets where name = 'site_url' limit 1;
  if api_key is null or sender is null then return new; end if;   -- alerts not set up yet
  site := coalesce(site, 'https://vsbcrawling.github.io/hometown-match/');
  link := site || '#pledge-' || new.id;

  what := case new.kind
            when 'event'  then 'A new fundraiser'
            when 'season' then 'New season sponsorships'
            else 'A new request for help' end;
  subject := new.org || ' needs your help: ' || new.title;

  for b in
    select p.* from business_prefs p
     where p.alerts
       and p.owner <> new.owner
       and (p.town = '' or lower(trim(p.town)) = lower(trim(new.town)))
       and (cardinality(p.cats) = 0 or p.cats && new.cats)
     limit 250
  loop
    html :=
      '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">'
      || '<p style="color:#5d6b82;margin:0 0 8px">' || html_escape(what) || ' in ' || html_escape(new.town) || '</p>'
      || '<h2 style="margin:0 0 4px">' || html_escape(new.title) || '</h2>'
      || '<p style="margin:0 0 12px;font-weight:bold">' || html_escape(new.org) || '</p>'
      || case when new.event_date is not null then '<p style="margin:0 0 12px">' || to_char(new.event_date, 'FMDay, FMMonth FMDD, YYYY') || '</p>' else '' end
      || case when coalesce(new.details,'') <> '' then '<p style="margin:0 0 16px">' || html_escape(left(new.details, 400)) || '</p>' else '' end
      || case when coalesce(b.usual_gift,'') <> '' then '<p style="margin:0 0 16px;color:#5d6b82">Your usual gift: ' || html_escape(b.usual_gift) || '</p>' else '' end
      || '<p><a href="' || link || '" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Help with one tap</a></p>'
      || '<p style="color:#8a94a6;font-size:12px;margin-top:24px">You get this because ' || html_escape(b.org) || ' asked for Hometown Match alerts. Turn them off any time under "Get alerts" on the site.</p>'
      || '</div>';

    select net.http_post(
      url     := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
      body    := jsonb_build_object(
                   'sender',      jsonb_build_object('name', 'Hometown Match', 'email', sender),
                   'to',          jsonb_build_array(jsonb_build_object('email', b.email, 'name', b.org)),
                   'subject',     left(subject, 150),
                   'htmlContent', html,
                   'textContent', what || ': ' || new.title || ' (' || new.org || '). Help with one tap: ' || link)
    ) into req;

    insert into alert_log (listing_id, business, email, request_id) values (new.id, b.owner, b.email, req);
    sent := sent + 1;
  end loop;
  return new;
exception when others then
  raise warning 'Hometown Match alerts failed: %', sqlerrm;   -- never block a post because an email failed
  return new;
end $$;

drop trigger if exists listings_alert on public.listings;
create trigger listings_alert after insert on public.listings
  for each row execute function public.send_business_alerts();
