-- Hometown Match: organizers record gifts that sponsors gave outside the site (cash, a check, a basket dropped off)
-- and can email the business an invitation to join. When the business signs up with that email, the gift moves to
-- its account and counts toward its trophy.
-- Run AFTER thank_yous.sql and organizer_org.sql. Supabase > SQL Editor > New query > paste > Run. Safe to run again.

-- manual = true while the gift is still held by the organizer who entered it (the business hasn't joined yet).
alter table public.pledges add column if not exists manual boolean not null default false;

-- Private details for each entered gift (the pledges table is public, so the email lives here).
create table if not exists public.manual_gifts (
  pledge_id   uuid primary key references public.pledges(id) on delete cascade,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  email       text check (email is null or (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120)),
  entered_by  uuid references auth.users(id) on delete set null,
  invited_at  timestamptz,
  claimed_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists manual_gifts_email on public.manual_gifts (lower(email));
alter table public.manual_gifts enable row level security;
drop policy if exists "organizers see entered gifts" on public.manual_gifts;
create policy "organizers see entered gifts" on public.manual_gifts for select to authenticated
  using (public.is_listing_owner(listing_id));

-- Emails the business an invitation to join and claim the gift.
create or replace function public.invite_manual_gift(p_pledge uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare g record; p record; l record; site text; org_name text; gift text;
begin
  select * into g from manual_gifts where pledge_id = p_pledge;
  select * into p from pledges where id = p_pledge;
  select * into l from listings where id = p.listing_id;
  if g.pledge_id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can send this invitation'; end if;
  if g.email is null then raise exception 'Add the business''s email first'; end if;
  if g.claimed_by is not null then return false; end if;
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  org_name := coalesce(public.org_display_name(l.owner), l.org);
  gift := concat_ws(' · ', case when p.tier_name is not null then p.tier_name || ' sponsor' end, nullif(p.item, '') || case when p.qty > 1 then ' × ' || p.qty else '' end, case when p.amount > 0 then '$' || to_char(p.amount, 'FM999,999,990') end);
  perform public.send_simple_email(g.email, p.org,
    'Thank you from ' || org_name || ' – claim your spot on Hometown Match',
    '<p>Hi ' || html_escape(p.org) || ',</p>'
      || '<p>Thank you for supporting <b>' || html_escape(l.title) || '</b>' || coalesce(' with <b>' || html_escape(nullif(gift, '')) || '</b>', '') || '! '
      || html_escape(org_name) || ' has added your business as a supporter on Hometown Match, the site we use to run our fundraisers.</p>'
      || '<p>Create a free business account with this email and your gift moves to your account. You''ll get:</p>'
      || '<ul><li>Your business on the thank-you wall, with your logo, tagline and website</li>'
      || '<li>Trophies as your giving adds up across local causes</li>'
      || '<li>A heads-up when other local schools and teams need help</li></ul>'
      || '<p><a href="' || site || '#signup-business&e=' || public.url_enc(g.email) || '&n=' || public.url_enc(p.org)
      || '" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Claim your business</a></p>'
      || '<p style="color:#5d6b82">Use this email address (' || html_escape(g.email) || ') to sign up or sign in, and your gift will be waiting.</p>',
    l.id, auth.uid(), 'manual-gift-invite');
  update manual_gifts set invited_at = now() where pledge_id = p_pledge;
  return true;
end $$;
revoke all on function public.invite_manual_gift(uuid) from public, anon;
grant execute on function public.invite_manual_gift(uuid) to authenticated;

-- Records a gift given outside the site, with the same choices as the pledge form (a wish-list item such as
-- gift baskets, a category, or a sponsor level), so it counts toward that item. Returns the new pledge id.
drop function if exists public.add_manual_gift(uuid, text, text, numeric, text, boolean, boolean);
create or replace function public.add_manual_gift(p_listing uuid, p_business text, p_gift text, p_amount numeric default 0,
  p_email text default null, p_received boolean default true, p_invite boolean default true,
  p_cat text default null, p_item_id text default null, p_qty int default 1, p_tier_id text default null, p_tier_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare l record; pid uuid := gen_random_uuid(); em text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can add gifts'; end if;
  if char_length(trim(coalesce(p_business, ''))) not between 1 and 80 then raise exception 'Add the business name'; end if;
  if char_length(trim(coalesce(p_gift, ''))) > 120 then raise exception 'Keep what they gave under 120 characters'; end if;
  if nullif(trim(coalesce(p_gift, '')), '') is null and nullif(trim(coalesce(p_tier_name, '')), '') is null then raise exception 'Say what they gave'; end if;
  if em is not null and em !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That email doesn''t look right'; end if;
  if (select count(*) from manual_gifts where entered_by = auth.uid() and created_at > now() - interval '1 day') >= 100 then
    raise exception 'You can add up to 100 gifts a day';
  end if;
  insert into pledges (id, listing_id, owner, org, cat, item_id, item, qty, tier_id, tier_name, amount, ad, manual)
    values (pid, p_listing, auth.uid(), trim(p_business), coalesce(nullif(p_cat, ''), l.cat), nullif(p_item_id, ''), nullif(trim(coalesce(p_gift, '')), ''),
            least(500, greatest(1, coalesce(p_qty, 1))), nullif(p_tier_id, ''), nullif(trim(coalesce(p_tier_name, '')), ''),
            greatest(coalesce(p_amount, 0), 0), true, true);
  insert into manual_gifts (pledge_id, listing_id, email, entered_by) values (pid, p_listing, em, auth.uid());
  if em is not null then insert into pledge_contacts (pledge_id, contact) values (pid, em); end if;
  insert into pledge_decisions (pledge_id, status, decided_at) values (pid, 'accepted', now());
  if coalesce(p_received, true) then insert into confirmations (pledge_id) values (pid); end if;
  if em is not null and coalesce(p_invite, true) then perform public.invite_manual_gift(pid); end if;
  return pid;
end $$;
revoke all on function public.add_manual_gift(uuid, text, text, numeric, text, boolean, boolean, text, text, int, text, text) from public, anon;
grant execute on function public.add_manual_gift(uuid, text, text, numeric, text, boolean, boolean, text, text, int, text, text) to authenticated;

-- Adds or changes the email on an entered gift (and optionally sends the invitation).
create or replace function public.set_manual_gift_email(p_pledge uuid, p_email text, p_invite boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare em text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not exists (select 1 from manual_gifts g where g.pledge_id = p_pledge and public.is_listing_owner(g.listing_id) and g.claimed_by is null) then
    raise exception 'Only this fundraiser''s organizers can change this';
  end if;
  if em is null or em !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'That email doesn''t look right'; end if;
  update manual_gifts set email = em, invited_at = null where pledge_id = p_pledge;
  insert into pledge_contacts (pledge_id, contact) values (p_pledge, em) on conflict (pledge_id) do update set contact = em;
  if coalesce(p_invite, true) then perform public.invite_manual_gift(p_pledge); end if;
end $$;
revoke all on function public.set_manual_gift_email(uuid, text, boolean) from public, anon;
grant execute on function public.set_manual_gift_email(uuid, text, boolean) to authenticated;

-- Called by the app when a business signs in: moves gifts entered for its email into its account.
create or replace function public.claim_manual_gifts() returns integer
language plpgsql security definer set search_path = public as $$
declare my_email text; n integer := 0; r record;
begin
  if public.my_role() is distinct from 'business' then return 0; end if;
  select lower(email) into my_email from auth.users where id = auth.uid();
  for r in select g.pledge_id from manual_gifts g where lower(g.email) = my_email and g.claimed_by is null loop
    update pledges set owner = auth.uid(), manual = false where id = r.pledge_id;
    update manual_gifts set claimed_by = auth.uid() where pledge_id = r.pledge_id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.claim_manual_gifts() from public, anon;
grant execute on function public.claim_manual_gifts() to authenticated;

-- Organizers can remove a gift they entered (the existing "withdraw pledge" policy already allows this),
-- and gifts still waiting to be claimed don't send pledge emails to the organizer who entered them.
-- Thank-you emails for those gifts go to the email the organizer typed in.
do $$ declare def text; begin
  def := pg_get_functiondef('public.email_pledge_update(uuid,text)'::regprocedure);
  if position('p.manual' in def) = 0 then
    execute replace(def, 'select * into p from pledges where id = p_pledge;',
      'select * into p from pledges where id = p_pledge; if coalesce(p.manual, false) then return; end if;');
  end if;
exception when undefined_function then null;
end $$;
do $$ declare def text; begin
  def := pg_get_functiondef('public.send_thank_yous(uuid,text,uuid[])'::regprocedure);
  if position('manual_gifts' in def) = 0 then
    execute replace(def, 'continue when b.email is null;',
      'if p.manual then select g.email, p.org as org into b from manual_gifts g where g.pledge_id = p.id; end if; continue when b.email is null;');
  end if;
exception when undefined_function then null;
end $$;

-- Wording: the "supporters wall" is now called the "thank-you wall" in emails.
do $$ declare f text; def text; begin
  foreach f in array array['public.email_pledge_update(uuid,text)', 'public.send_thank_yous(uuid,text,uuid[])', 'public.org_week_summary(uuid)'] loop
    begin
      def := pg_get_functiondef(f::regprocedure);
      if position('supporters wall' in def) > 0 or position('Thank supporters' in def) > 0 then
        execute replace(replace(def, 'supporters wall', 'thank-you wall'), 'Thank supporters', 'Send thank-yous');
      end if;
    exception when undefined_function then null;
    end;
  end loop;
end $$;
