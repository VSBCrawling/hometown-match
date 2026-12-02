-- Hometown Match: text-message (SMS) alerts for businesses, sent through Brevo.
-- Run AFTER alerts.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.
-- Texts only go out once you store your Brevo SMS sender (see README.md, "Text alerts").

alter table public.business_prefs add column if not exists phone text
  check (phone is null or phone ~ '^\+?[0-9]{10,15}$');
alter table public.business_prefs add column if not exists sms boolean not null default false;
alter table public.alert_log add column if not exists channel text not null default 'email';

create or replace function public.send_sms_alerts() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  api_key  text;
  sender   text;
  site     text;
  b        record;
  msg      text;
  req      bigint;
begin
  if new.kind not in ('event','season','need') then return new; end if;
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'brevo_sms_sender' limit 1;
  select decrypted_secret into site    from vault.decrypted_secrets where name = 'site_url' limit 1;
  if api_key is null or sender is null then return new; end if;   -- text alerts not switched on yet
  site := coalesce(site, 'https://vsbcrawling.github.io/hometown-match/');

  msg := 'Hometown Match: ' || left(new.org, 40) || ' needs help with ' || left(new.title, 50)
         || ' in ' || left(new.town, 30) || '. Help with one tap: ' || site || '#pledge-' || new.id
         || ' Reply STOP to opt out.';

  for b in
    select p.* from business_prefs p
     where p.sms and p.phone is not null
       and p.owner <> new.owner
       and (p.town = '' or lower(trim(p.town)) = lower(trim(new.town)))
       and (cardinality(p.cats) = 0 or p.cats && new.cats)
     limit 100
  loop
    select net.http_post(
      url     := 'https://api.brevo.com/v3/transactionalSMS/sms',
      headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
      body    := jsonb_build_object('type', 'transactional', 'sender', sender,
                   'recipient', regexp_replace(b.phone, '[^0-9]', '', 'g'), 'content', msg, 'tag', 'hometown-match')
    ) into req;
    insert into alert_log (listing_id, business, email, request_id, channel) values (new.id, b.owner, b.phone, req, 'sms');
  end loop;
  return new;
exception when others then
  raise warning 'Hometown Match text alerts failed: %', sqlerrm;
  return new;
end $$;

drop trigger if exists listings_sms_alert on public.listings;
create trigger listings_sms_alert after insert on public.listings
  for each row execute function public.send_sms_alerts();
