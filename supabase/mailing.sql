-- Hometown Match: private mailing addresses for organizations and businesses, for physical thank-you cards.
-- Run AFTER manual_gifts.sql. Supabase > SQL Editor > New query > paste > Run. Safe to run again.
--
-- Addresses are NOT public. An organization's address is seen by its own organizers; a business's address is seen by
-- the business and by the organizers of fundraisers it gave to (to mail it a thank-you card); site admins see all.

create table if not exists public.mailing_addresses (
  owner       uuid primary key,          -- a business's user id, or an organization (its id or its chair's user id)
  attn        text check (char_length(attn) <= 100),
  line1       text not null check (char_length(trim(line1)) between 1 and 100),
  line2       text check (char_length(line2) <= 100),
  city        text not null check (char_length(trim(city)) between 1 and 60),
  state       text not null check (state ~ '^[A-Z]{2}$'),
  zip         text not null check (zip ~ '^[0-9]{5}(-[0-9]{4})?$'),
  updated_by  uuid default auth.uid(),
  updated_at  timestamptz not null default now()
);
alter table public.mailing_addresses enable row level security;
drop policy if exists "see own mailing address"  on public.mailing_addresses;
drop policy if exists "add own mailing address"  on public.mailing_addresses;
drop policy if exists "edit own mailing address" on public.mailing_addresses;
create policy "see own mailing address" on public.mailing_addresses for select to authenticated
  using (owner = auth.uid() or public.manages(owner) or public.is_admin());
create policy "add own mailing address" on public.mailing_addresses for insert to authenticated
  with check (owner = auth.uid() or public.manages(owner));
create policy "edit own mailing address" on public.mailing_addresses for update to authenticated
  using (owner = auth.uid() or public.manages(owner)) with check (owner = auth.uid() or public.manages(owner));

-- A mailing address for gifts entered offline from businesses that aren't on the site yet.
alter table public.manual_gifts add column if not exists mail_line1 text check (char_length(mail_line1) <= 100);
alter table public.manual_gifts add column if not exists mail_line2 text check (char_length(mail_line2) <= 100);
alter table public.manual_gifts add column if not exists mail_city  text check (char_length(mail_city) <= 60);
alter table public.manual_gifts add column if not exists mail_state text check (mail_state is null or mail_state ~ '^[A-Z]{2}$');
alter table public.manual_gifts add column if not exists mail_zip   text check (mail_zip is null or mail_zip ~ '^[0-9]{5}(-[0-9]{4})?$');

create or replace function public.set_manual_gift_address(p_pledge uuid, p_line1 text, p_line2 text, p_city text, p_state text, p_zip text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from manual_gifts g where g.pledge_id = p_pledge and public.is_listing_owner(g.listing_id)) then
    raise exception 'Only this fundraiser''s organizers can change this';
  end if;
  if nullif(trim(coalesce(p_line1, '')), '') is null then
    update manual_gifts set mail_line1 = null, mail_line2 = null, mail_city = null, mail_state = null, mail_zip = null where pledge_id = p_pledge;
    return;
  end if;
  if nullif(trim(coalesce(p_city, '')), '') is null or upper(trim(coalesce(p_state, ''))) !~ '^[A-Z]{2}$' or trim(coalesce(p_zip, '')) !~ '^[0-9]{5}(-[0-9]{4})?$' then
    raise exception 'Add the street, town, 2-letter state and ZIP code';
  end if;
  update manual_gifts set mail_line1 = left(trim(p_line1), 100), mail_line2 = nullif(left(trim(coalesce(p_line2, '')), 100), ''),
         mail_city = left(trim(p_city), 60), mail_state = upper(trim(p_state)), mail_zip = trim(p_zip)
   where pledge_id = p_pledge;
end $$;
revoke all on function public.set_manual_gift_address(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.set_manual_gift_address(uuid, text, text, text, text, text) to authenticated;

-- The thank-you card mailing list for one fundraiser: every business that gave (not declined), with its mailing address
-- (from its account, or typed in with an offline gift), the gift, and the organization's return address.
-- Used for the CSV download now, and later for the print-and-mail partner.
create or replace function public.thank_you_mailing_list(p_listing uuid)
returns table (pledge_id uuid, business text, attn text, line1 text, line2 text, city text, state text, zip text,
               gift text, received boolean, from_org text, from_line1 text, from_line2 text, from_city text, from_state text, from_zip text)
language plpgsql stable security definer set search_path = public as $$
declare l record; o record;
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can see this'; end if;
  select * into o from mailing_addresses where owner = l.owner;
  return query
  select p.id,
         coalesce(nullif(bpf.name, ''), p.org),
         a.attn,
         coalesce(a.line1, g.mail_line1), coalesce(a.line2, g.mail_line2), coalesce(a.city, g.mail_city),
         coalesce(a.state, g.mail_state), coalesce(a.zip, g.mail_zip),
         concat_ws(' · ', case when p.tier_name is not null then p.tier_name || ' sponsor' end,
                   nullif(p.item, '') || case when p.qty > 1 then ' × ' || p.qty else '' end),
         exists (select 1 from confirmations c where c.pledge_id = p.id),
         coalesce(public.org_display_name(l.owner), l.org), o.line1, o.line2, o.city, o.state, o.zip
    from pledges p
    left join mailing_addresses a on a.owner = p.owner and not p.manual
    left join manual_gifts g on g.pledge_id = p.id
    left join business_profiles bpf on bpf.owner = p.owner and not p.manual
   where p.listing_id = p_listing
     and not exists (select 1 from pledge_decisions d where d.pledge_id = p.id and d.status = 'declined')
   order by 2;
end $$;
revoke all on function public.thank_you_mailing_list(uuid) from public, anon;
grant execute on function public.thank_you_mailing_list(uuid) to authenticated;
