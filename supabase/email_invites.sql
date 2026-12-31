-- Hometown Match: organizers invite businesses that aren't on Hometown Match yet, by email.
-- When the business signs up with that email, the invitation appears in "Invitations for you".
-- Run after families.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.email_invites (
  id             uuid primary key default gen_random_uuid(),
  listing_id     uuid not null references public.listings(id) on delete cascade,
  email          text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  business_name  text not null check (char_length(business_name) between 1 and 80),
  note           text check (char_length(note) <= 300),
  invited_by     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  claimed_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);
create unique index if not exists email_invites_once on public.email_invites (listing_id, lower(email));

alter table public.email_invites enable row level security;
drop policy if exists "see sent email invites" on public.email_invites;
drop policy if exists "send email invites"     on public.email_invites;
drop policy if exists "cancel email invites"   on public.email_invites;
create policy "see sent email invites" on public.email_invites for select to authenticated using (invited_by = auth.uid());
create policy "send email invites" on public.email_invites for insert to authenticated
  with check (invited_by = auth.uid() and claimed_by is null and public.is_listing_owner(listing_id) and public.my_role() = 'organizer'
              and (select count(*) from public.email_invites e where e.invited_by = auth.uid() and e.created_at > now() - interval '1 day') < 20);
create policy "cancel email invites" on public.email_invites for delete to authenticated using (invited_by = auth.uid() and claimed_by is null);

create or replace function public.on_email_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; l record;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select * into l from listings where id = new.listing_id;
  perform public.send_simple_email(new.email, new.business_name,
    l.org || ' invited ' || new.business_name || ' to support ' || l.title,
    '<p>Hi ' || html_escape(new.business_name) || ',</p>'
      || '<p><b>' || html_escape(l.org) || '</b> thinks your business would be a great fit to help with <b>' || html_escape(l.title) || '</b>'
      || coalesce(' on ' || to_char(l.event_date, 'FMMonth FMDD'), '') || ' in ' || html_escape(l.town) || '.</p>'
      || coalesce('<p style="padding:10px 12px;background:#f6f8fb;border-radius:8px">"' || html_escape(new.note) || '"</p>', '')
      || '<p><b>Why it matters:</b> a small gift from a local business, like a gift basket or a gift card, helps kids, teams and neighbors right here in town. And everyone in the community sees who stepped up.</p><p>Hometown Match connects local causes with local businesses. It is free to join, and here is what you get:</p><ul style="padding-left:20px;line-height:1.6"><li>A public thank-you from every cause you help, on the thank-you wall</li><li>Your own page about your business and the causes you have supported, with a link you can share</li><li>Trophies as you give, and mailed thank-you cards from the organizers who send them</li></ul>'
      || '<p><a href="' || site || '#signup-business" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Join and help</a></p>'
      || '<p style="color:#5d6b82">Sign up with this email address (' || html_escape(new.email) || ') and the invitation will be waiting for you.</p>',
    new.listing_id, new.invited_by, 'email-invite');
  return new;
end $$;
drop trigger if exists email_invite_send on public.email_invites;
create trigger email_invite_send after insert on public.email_invites
  for each row execute function public.on_email_invite();

-- Called by the app when a business signs in: turns its email invites into regular invitations.
create or replace function public.claim_email_invites() returns integer
language plpgsql security definer set search_path = public as $$
declare my_email text; n integer := 0; r record;
begin
  if public.my_role() is distinct from 'business' then return 0; end if;
  select email into my_email from auth.users where id = auth.uid();
  for r in select * from email_invites where lower(email) = lower(my_email) and claimed_by is null loop
    insert into invitations (listing_id, business, invited_by, note) values (r.listing_id, auth.uid(), r.invited_by, r.note)
      on conflict (listing_id, business) do nothing;
    update email_invites set claimed_by = auth.uid() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.claim_email_invites() from public, anon;
grant execute on function public.claim_email_invites() to authenticated;
