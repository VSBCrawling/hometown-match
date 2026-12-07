-- Hometown Match: organizers accept or decline each pledge, then confirm the gift arrived.
-- Run AFTER business_profile.sql (and again after any re-run of schema.sql).
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.pledge_decisions (
  pledge_id   uuid primary key references public.pledges(id) on delete cascade,
  status      text not null check (status in ('accepted','declined')),
  decided_at  timestamptz not null default now()
);
alter table public.pledge_decisions enable row level security;
drop policy if exists "read decisions"   on public.pledge_decisions;
drop policy if exists "decide pledge"    on public.pledge_decisions;
drop policy if exists "change decision"  on public.pledge_decisions;
drop policy if exists "undo decision"    on public.pledge_decisions;
create policy "read decisions"  on public.pledge_decisions for select using (true);
create policy "decide pledge"   on public.pledge_decisions for insert to authenticated with check (public.is_pledge_listing_owner(pledge_id));
create policy "change decision" on public.pledge_decisions for update to authenticated using (public.is_pledge_listing_owner(pledge_id)) with check (public.is_pledge_listing_owner(pledge_id));
create policy "undo decision"   on public.pledge_decisions for delete to authenticated using (public.is_pledge_listing_owner(pledge_id));

-- A declined pledge can't be marked as received.
drop policy if exists "confirm" on public.confirmations;
create policy "confirm" on public.confirmations for insert to authenticated
  with check (public.is_pledge_listing_owner(pledge_id)
              and not exists (select 1 from public.pledge_decisions d where d.pledge_id = confirmations.pledge_id and d.status = 'declined'));

-- Email the business when its pledge is accepted, declined or received.
create or replace function public.email_pledge_update(p_pledge uuid, p_kind text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare api_key text; sender text; site text; p record; l record; b record; subj text; body text; req bigint;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  select decrypted_secret into site    from vault.decrypted_secrets where name = 'site_url' limit 1;
  if api_key is null or sender is null then return; end if;
  select * into p from pledges where id = p_pledge;
  select * into l from listings where id = p.listing_id;
  select coalesce(bp.email, u.email) as email, coalesce(bpf.name, bp.org, p.org) as org
    into b from auth.users u left join business_prefs bp on bp.owner = u.id left join business_profiles bpf on bpf.owner = u.id
   where u.id = p.owner;
  if b.email is null or l.id is null then return; end if;
  site := coalesce(site, 'https://hometownmatch.org/');
  if p_kind = 'accepted' then
    subj := l.org || ' accepted your pledge for ' || l.title;
    body := 'Great news! ' || html_escape(l.org) || ' accepted your pledge' || coalesce(' of ' || html_escape(p.item), '') || ' for <b>' || html_escape(l.title) || '</b>. Please arrange delivery with them using the contact details on the fundraiser.';
  elsif p_kind = 'declined' then
    subj := 'An update on your pledge for ' || l.title;
    body := html_escape(l.org) || ' won''t need your pledge for <b>' || html_escape(l.title) || '</b> this time. Thank you so much for offering to help. There are more local causes on Hometown Match that would love your support.';
  else
    subj := 'Thank you! ' || l.org || ' received your gift';
    body := html_escape(l.org) || ' confirmed they received your gift for <b>' || html_escape(l.title) || '</b>. It now counts toward your Hometown Match trophy, and your business is thanked on the thank-you wall.';
  end if;
  select net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object('sender', jsonb_build_object('name', 'Hometown Match', 'email', sender),
              'to', jsonb_build_array(jsonb_build_object('email', b.email, 'name', b.org)),
              'subject', left(subj, 150),
              'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828"><p>Hi ' || html_escape(b.org) || ',</p><p>' || body || '</p><p><a href="' || site || '#l-' || l.id || '" style="color:#0a5cff;font-weight:bold">Open the fundraiser</a></p><p style="color:#8a94a6;font-size:12px"><b style="color:#0a5cff;font-size:13px">People helping people through fundraising.</b><br>Sent by <a href="https://hometownmatch.org/" style="color:#8a94a6">Hometown Match</a>, where local schools, clubs and teams connect with the businesses and families who support them. You are getting this email because of your account or an invitation on Hometown Match. Questions? Write to hello@hometownmatch.org.</p></div>',
              'textContent', regexp_replace(body, '<[^>]+>', '', 'g') || ' ' || site || '#l-' || l.id)
  ) into req;
  insert into alert_log (listing_id, business, email, request_id, channel) values (l.id, p.owner, b.email, req, 'pledge-' || p_kind);
exception when others then
  raise warning 'Hometown Match pledge email failed: %', sqlerrm;
end $$;

create or replace function public.on_pledge_decision() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    perform public.email_pledge_update(new.pledge_id, new.status);
  end if;
  return new;
end $$;
drop trigger if exists pledge_decision_email on public.pledge_decisions;
create trigger pledge_decision_email after insert or update on public.pledge_decisions
  for each row execute function public.on_pledge_decision();

create or replace function public.on_pledge_received() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.email_pledge_update(new.pledge_id, 'received');
  return new;
end $$;
drop trigger if exists pledge_received_email on public.confirmations;
create trigger pledge_received_email after insert on public.confirmations
  for each row execute function public.on_pledge_received();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pledge_decisions') then
    alter publication supabase_realtime add table public.pledge_decisions;
  end if;
end $$;
