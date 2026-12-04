-- Hometown Match: the thank-you mailing list (CSV) costs $19.99 per fundraiser.
-- Run AFTER mailing.sql and card_orders.sql. Safe to run again.
--   The organizer asks to buy it; admins get an email and send a Square payment link (or the organizer pays a fixed
--   Square link you save in Vault as 'csv_payment_link'). When an admin marks it paid, the organizer gets an email and
--   the download unlocks. It's included free with a paid mailed-card order.
--   Until then the mailing list shows businesses and gifts but not street addresses.

create table if not exists public.csv_purchases (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null unique references public.listings(id) on delete cascade,
  requested_by uuid default auth.uid() references auth.users(id) on delete set null,
  price        numeric(8,2) not null default 19.99,
  status       text not null default 'requested' check (status in ('requested', 'paid', 'free', 'canceled')),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
alter table public.csv_purchases enable row level security;
drop policy if exists "see csv purchases" on public.csv_purchases;
create policy "see csv purchases" on public.csv_purchases for select to authenticated
  using (public.is_admin() or exists (select 1 from listings l where l.id = listing_id and public.manages(l.owner)));
-- no insert/update policies: only the functions below change it

create or replace function public.mailing_list_unlocked(p_listing uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from csv_purchases where listing_id = p_listing and status in ('paid', 'free'))
      or exists (select 1 from card_orders where listing_id = p_listing and status in ('paid', 'mailed'))
$$;
grant execute on function public.mailing_list_unlocked(uuid) to authenticated;

-- Same list as before, plus has_address. Street addresses only once it's unlocked. Admins can read any list.
drop function if exists public.thank_you_mailing_list(uuid);
create function public.thank_you_mailing_list(p_listing uuid)
returns table (pledge_id uuid, business text, attn text, line1 text, line2 text, city text, state text, zip text,
               gift text, received boolean, from_org text, from_line1 text, from_line2 text, from_city text, from_state text, from_zip text,
               has_address boolean)
language plpgsql stable security definer set search_path = public as $$
declare l record; o record; ok boolean;
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not (public.manages(l.owner) or public.is_admin()) then raise exception 'Only this fundraiser''s organizers can see this'; end if;
  ok := public.mailing_list_unlocked(p_listing);
  select * into o from mailing_addresses where owner = l.owner;
  return query
  select x.pledge_id, x.business,
         case when ok then x.attn end, case when ok then x.line1 end, case when ok then x.line2 end,
         case when ok then x.city end, case when ok then x.state end, case when ok then x.zip end,
         x.gift, x.received, x.from_org, x.from_line1, x.from_line2, x.from_city, x.from_state, x.from_zip,
         x.line1 is not null
  from (
    select p.id as pledge_id,
           coalesce(nullif(bpf.name, ''), p.org) as business,
           a.attn,
           coalesce(a.line1, g.mail_line1) as line1, coalesce(a.line2, g.mail_line2) as line2, coalesce(a.city, g.mail_city) as city,
           coalesce(a.state, g.mail_state) as state, coalesce(a.zip, g.mail_zip) as zip,
           concat_ws(' · ', case when p.tier_name is not null then p.tier_name || ' sponsor' end,
                     nullif(p.item, '') || case when p.qty > 1 then ' × ' || p.qty else '' end) as gift,
           exists (select 1 from confirmations c where c.pledge_id = p.id) as received,
           coalesce(public.org_display_name(l.owner), l.org) as from_org,
           o.line1 as from_line1, o.line2 as from_line2, o.city as from_city, o.state as from_state, o.zip as from_zip
      from pledges p
      left join mailing_addresses a on a.owner = p.owner and not p.manual
      left join manual_gifts g on g.pledge_id = p.id
      left join business_profiles bpf on bpf.owner = p.owner and not p.manual
     where p.listing_id = p_listing
       and not exists (select 1 from pledge_decisions d where d.pledge_id = p.id and d.status = 'declined')) x
  order by 2;
end $$;
revoke all on function public.thank_you_mailing_list(uuid) from public, anon;
grant execute on function public.thank_you_mailing_list(uuid) to authenticated;

-- Card orders count businesses with an address; they now use has_address.
do $$
declare src text;
begin
  src := pg_get_functiondef('public.request_mailed_cards(uuid,text,text)'::regprocedure);
  if src like '%m.line1 is not null%' then
    execute replace(replace(src, 'm.line1 is not null', 'm.has_address'), 'm.line1 is null', 'not m.has_address');
  end if;
end $$;

-- Organizer: ask to buy the list. Returns {status, price, link}.
create or replace function public.request_mailing_list(p_listing uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l record; c record; link text; site text; who text;
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can do that'; end if;
  select decrypted_secret into link from vault.decrypted_secrets where name = 'csv_payment_link' limit 1;
  if public.mailing_list_unlocked(p_listing) then return jsonb_build_object('status', 'paid'); end if;
  select * into c from csv_purchases where listing_id = p_listing;
  if c.id is not null and c.status = 'requested' then
    return jsonb_build_object('status', 'requested', 'price', c.price, 'link', link);
  end if;
  insert into csv_purchases (listing_id) values (p_listing)
    on conflict (listing_id) do update set status = 'requested', created_at = now(), requested_by = auth.uid(), paid_at = null
    returning * into c;
  select email into who from auth.users where id = auth.uid();
  perform public.email_admins('Mailing list purchase: ' || coalesce(public.org_display_name(l.owner), l.org) || ' ($' || c.price || ')',
    '<p><b>' || html_escape(coalesce(public.org_display_name(l.owner), l.org)) || '</b> (' || html_escape(coalesce(who, '')) || ') wants the thank-you mailing list for <b>'
      || html_escape(l.title) || '</b> for $' || c.price || '.</p><p>Send them a Square payment link'
      || case when link is not null then ' (they were also shown your saved link)' else '' end
      || ', then mark it paid on the Admin page under Thank-you card orders.</p>', 'csv-purchase');
  return jsonb_build_object('status', 'requested', 'price', c.price, 'link', link);
end $$;
revoke all on function public.request_mailing_list(uuid) from public, anon;
grant execute on function public.request_mailing_list(uuid) to authenticated;

-- Admin: mark a purchase paid (or free / canceled). Paid or free emails the organizer.
create or replace function public.admin_set_csv_purchase(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare c record; l record; em text; nm text; site text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update csv_purchases set status = p_status, paid_at = case when p_status in ('paid', 'free') then now() end where id = p_id returning * into c;
  if c.id is null then raise exception 'Not found'; end if;
  if p_status in ('paid', 'free') then
    select * into l from listings where id = c.listing_id;
    select u.email, p.name into em, nm from auth.users u left join profiles p on p.id = u.id where u.id = c.requested_by;
    select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
    site := coalesce(site, 'https://hometownmatch.org/'); if right(site, 1) <> '/' then site := site || '/'; end if;
    if em is not null then
      perform public.send_simple_email(em, nm, 'Your thank-you mailing list is ready',
        '<p>Hi' || coalesce(' ' || html_escape(nm), '') || ',</p><p>' || case when p_status = 'paid' then 'Thanks for your payment! ' else '' end
          || 'The thank-you mailing list for <b>' || html_escape(l.title) || '</b> is unlocked. Open your dashboard, tap <b>Send thank-yous</b>, then <b>Download mailing list</b>.</p>'
          || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">Open your dashboard</a></p>',
        l.id, c.requested_by, 'csv-ready');
    end if;
  end if;
end $$;
revoke all on function public.admin_set_csv_purchase(uuid, text) from public, anon;
grant execute on function public.admin_set_csv_purchase(uuid, text) to authenticated;
