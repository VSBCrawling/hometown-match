-- Hometown Match: organizers ask Hometown Match to print and mail their thank-you cards (a paid service).
-- Run AFTER mailing.sql. Safe to run again.
-- Each request is saved here and emailed to the site admins, who send a Square invoice, then mail the cards.

create table if not exists public.card_orders (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings(id) on delete cascade,
  requested_by uuid default auth.uid(),
  style        text not null check (style in ('postcard', 'folded')),
  message      text not null check (char_length(message) between 10 and 3000),
  cards        int  not null check (cards > 0),
  missing      int  not null default 0,
  price_each   numeric(8,2) not null,
  total        numeric(10,2) not null,
  status       text not null default 'requested' check (status in ('requested', 'invoiced', 'paid', 'mailed', 'canceled')),
  created_at   timestamptz not null default now()
);
alter table public.card_orders enable row level security;
drop policy if exists "see card orders" on public.card_orders;
create policy "see card orders" on public.card_orders for select to authenticated
  using (public.is_admin() or exists (select 1 from public.listings l where l.id = listing_id and public.manages(l.owner)));
drop policy if exists "admins update card orders" on public.card_orders;
create policy "admins update card orders" on public.card_orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Prices live here so they can change without touching the website.
create or replace function public.card_prices() returns jsonb language sql immutable as $$
  select '{"postcard": 2.50, "folded": 3.50, "minimum": 25}'::jsonb
$$;
grant execute on function public.card_prices() to anon, authenticated;

create or replace function public.request_mailed_cards(p_listing uuid, p_style text, p_message text)
returns public.card_orders
language plpgsql security definer set search_path = public as $$
declare l record; o record; n int; miss int; pr jsonb := public.card_prices(); each numeric; tot numeric;
        r card_orders; em text; site text; org_name text; label text;
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can order cards'; end if;
  if p_style not in ('postcard', 'folded') then raise exception 'Pick a card style'; end if;
  if char_length(trim(coalesce(p_message, ''))) < 10 then raise exception 'Write a short thank-you message'; end if;
  if not exists (select 1 from mailing_addresses where owner = l.owner) then raise exception 'Add your organization''s mailing address first'; end if;
  if exists (select 1 from card_orders where listing_id = p_listing and status in ('requested', 'invoiced', 'paid')) then
    raise exception 'You already have a card order in progress for this fundraiser. Write to hello@hometownmatch.org to change it.';
  end if;
  select count(*) filter (where m.line1 is not null), count(*) filter (where m.line1 is null) into n, miss
    from public.thank_you_mailing_list(p_listing) m;
  if n = 0 then raise exception 'None of the businesses have a mailing address yet'; end if;
  each := (pr ->> p_style)::numeric;
  tot := greatest(n * each, (pr ->> 'minimum')::numeric);
  insert into card_orders (listing_id, style, message, cards, missing, price_each, total)
    values (p_listing, p_style, left(trim(p_message), 3000), n, miss, each, tot) returning * into r;

  select email into em from auth.users where id = auth.uid();
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  org_name := coalesce(public.org_display_name(l.owner), l.org);
  label := case p_style when 'postcard' then 'Thank-you postcards' else 'Folded cards in envelopes' end;
  begin
    perform public.email_admins('Card order: ' || n || ' cards for ' || org_name || ' ($' || to_char(tot, 'FM999,990.00') || ')',
      '<p><b>' || html_escape(org_name) || '</b> asked Hometown Match to mail thank-you cards for <b>' || html_escape(l.title) || '</b>.</p>'
      || '<ul><li>' || label || ': <b>' || n || '</b> × $' || to_char(each, 'FM990.00') || '</li>'
      || '<li>Total to invoice: <b>$' || to_char(tot, 'FM999,990.00') || '</b></li>'
      || case when miss > 0 then '<li>' || miss || ' business(es) have no mailing address and are not included</li>' else '' end
      || '<li>Requested by: ' || html_escape(coalesce(em, 'unknown')) || '</li></ul>'
      || '<p><b>Message:</b></p><blockquote style="white-space:pre-wrap;border-left:3px solid #ccc;margin:0;padding-left:12px">' || html_escape(r.message) || '</blockquote>'
      || '<p>Next: send a Square invoice to ' || html_escape(coalesce(em, 'the organizer')) || ', then download the mailing list from the fundraiser''s thank-you panel and send it to the printer.</p>'
      || '<p><a href="' || site || '#l-' || l.id || '">Open the fundraiser</a></p>',
      'admin-card-order');
    if em is not null then
      perform public.send_simple_email(em, org_name, 'We got your thank-you card order',
        '<p>Thanks! We received your order to mail thank-you cards for <b>' || html_escape(l.title) || '</b>.</p>'
        || '<ul><li>' || label || ': <b>' || n || '</b></li><li>Total: <b>$' || to_char(tot, 'FM999,990.00') || '</b></li></ul>'
        || '<p>We''ll email you a secure payment link (Square) shortly. Your cards are printed and mailed once it''s paid.</p>'
        || '<p>Questions or changes? Just reply to this email.</p>',
        p_listing, auth.uid(), 'card-order');
    end if;
  exception when others then null;  -- the order is saved even if an email fails
  end;
  return r;
end $$;
revoke all on function public.request_mailed_cards(uuid, text, text) from public, anon;
grant execute on function public.request_mailed_cards(uuid, text, text) to authenticated;
