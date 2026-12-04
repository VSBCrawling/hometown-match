-- Hometown Match: organizers pay with Square right on the site, for the $19.99 mailing list and for mailed letters.
-- Run AFTER card_orders.sql, mailing_list_purchase.sql and card_letters.sql. Safe to run again.
-- Works with two Supabase Edge Functions (supabase/functions/square-checkout and square-webhook):
--   square-checkout: the organizer taps "Pay now"; it asks square_prepare() what's owed, creates a Square payment link,
--                    saves it with square_link_saved(), and sends the organizer to Square's checkout page.
--   square-webhook:  Square says a payment completed; it checks Square's signature and calls square_mark_paid().
-- Paying the mailing list unlocks it right away. Paying for letters marks the order Paid and emails the admins
-- ("ready to send with Lob"). Admins can still mark things paid by hand.

create table if not exists public.square_payments (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null,
  ref_id       uuid not null,                 -- csv_purchases.id or card_orders.id
  listing_id   uuid references public.listings(id) on delete cascade,
  amount_cents int not null,
  link_id      text,
  sq_order_id  text unique,
  url          text,
  status       text not null default 'open' check (status in ('open', 'paid')),
  payment_id   text,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
alter table public.square_payments drop constraint if exists square_payments_kind_check;
alter table public.square_payments add constraint square_payments_kind_check check (kind in ('csv', 'letters', 'test'));
create index if not exists square_payments_ref on public.square_payments (ref_id);
alter table public.square_payments enable row level security;
drop policy if exists "see square payments" on public.square_payments;
create policy "see square payments" on public.square_payments for select to authenticated
  using (public.is_admin() or exists (select 1 from listings l where l.id = listing_id and public.manages(l.owner)));

-- Unlock a mailing list (paid or free) and email the organizer. Used by admins and by Square.
create or replace function public.csv_unlock(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare c record; l record; em text; nm text; site text;
begin
  update csv_purchases set status = p_status, paid_at = case when p_status in ('paid', 'free') then now() end where id = p_id returning * into c;
  if c.id is null then raise exception 'Not found'; end if;
  if p_status not in ('paid', 'free') then return; end if;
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
end $$;
revoke all on function public.csv_unlock(uuid, text) from public, anon, authenticated;

create or replace function public.admin_set_csv_purchase(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  perform public.csv_unlock(p_id, p_status);
end $$;

-- Organizer: what's owed for this fundraiser. Creates the mailing-list purchase if needed.
-- Returns {kind, ref_id, listing_id, amount_cents, name, email, existing_url}.
create or replace function public.square_prepare(p_kind text, p_listing uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l record; c record; o record; em text; amt int; nm text; ref uuid; sp record;
begin
  if p_kind = 'test' then   -- admins: a $1 payment to check Square end to end (use a sandbox test card)
    if not public.is_admin() then raise exception 'Admins only'; end if;
    select email into em from auth.users where id = auth.uid();
    return jsonb_build_object('kind', 'test', 'ref_id', gen_random_uuid(), 'listing_id', null, 'amount_cents', 100,
                              'name', 'Hometown Match test payment', 'email', em, 'existing_url', null);
  end if;
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can pay for this'; end if;
  select email into em from auth.users where id = auth.uid();
  if p_kind = 'csv' then
    if public.mailing_list_unlocked(p_listing) then raise exception 'The mailing list is already unlocked'; end if;
    select * into c from csv_purchases where listing_id = p_listing;
    if c.id is null or c.status = 'canceled' then
      insert into csv_purchases (listing_id) values (p_listing)
        on conflict (listing_id) do update set status = 'requested', created_at = now(), requested_by = auth.uid(), paid_at = null
        returning * into c;
    end if;
    ref := c.id; amt := round(c.price * 100); nm := 'Thank-you mailing list: ' || l.title;
  elsif p_kind = 'letters' then
    select * into o from card_orders where listing_id = p_listing and status in ('requested', 'invoiced') order by created_at desc limit 1;
    if o.id is null then raise exception 'There''s no letter order waiting for payment'; end if;
    ref := o.id; amt := round(o.total * 100); nm := 'Thank-you letters (' || o.cards || '): ' || l.title;
  else
    raise exception 'Unknown purchase';
  end if;
  select * into sp from square_payments where ref_id = ref and status = 'open' and amount_cents = amt and url is not null
    and created_at > now() - interval '20 hours' order by created_at desc limit 1;
  return jsonb_build_object('kind', p_kind, 'ref_id', ref, 'listing_id', p_listing, 'amount_cents', amt,
                            'name', left(nm, 250), 'email', em, 'existing_url', sp.url);
end $$;
revoke all on function public.square_prepare(text, uuid) from public, anon;
grant execute on function public.square_prepare(text, uuid) to authenticated;

-- Edge function only (service role): remember the link Square made.
create or replace function public.square_link_saved(p_kind text, p_ref uuid, p_listing uuid, p_amount int,
                                                    p_link_id text, p_order_id text, p_url text, p_user uuid) returns void
language sql security definer set search_path = public as $$
  insert into square_payments (kind, ref_id, listing_id, amount_cents, link_id, sq_order_id, url, created_by)
  values (p_kind, p_ref, p_listing, p_amount, p_link_id, p_order_id, p_url, p_user)
  on conflict (sq_order_id) do nothing;
$$;
revoke all on function public.square_link_saved(text, uuid, uuid, int, text, text, text, uuid) from public, anon, authenticated;

-- Edge function only (service role): Square says this order was paid.
create or replace function public.square_mark_paid(p_order_id text, p_payment_id text, p_amount int) returns text
language plpgsql security definer set search_path = public as $$
declare sp record; o record; l record;
begin
  select * into sp from square_payments where sq_order_id = p_order_id;
  if sp.id is null then return 'unknown order'; end if;
  if sp.status = 'paid' then return 'already paid'; end if;
  if p_amount is not null and p_amount < sp.amount_cents then return 'amount too low'; end if;
  update square_payments set status = 'paid', payment_id = p_payment_id, paid_at = now() where id = sp.id;
  if sp.kind = 'test' then
    perform public.email_admins('Square test payment received ($' || to_char(sp.amount_cents / 100.0, 'FM990.00') || ')',
      '<p>Square checkout is working: the test payment came through and the webhook was verified.</p>', 'square-test');
  elsif sp.kind = 'csv' then
    perform public.csv_unlock(sp.ref_id, 'paid');
  else
    update card_orders set status = 'paid' where id = sp.ref_id and status in ('requested', 'invoiced') returning * into o;
    if o.id is not null then
      select * into l from listings where id = o.listing_id;
      perform public.email_admins('Paid: ' || o.cards || ' thank-you letters for ' || coalesce(public.org_display_name(l.owner), l.org) || ' ($' || to_char(o.total, 'FM999,990.00') || ')',
        '<p><b>' || html_escape(coalesce(public.org_display_name(l.owner), l.org)) || '</b> paid $' || to_char(o.total, 'FM999,990.00') || ' with Square for '
          || o.cards || ' thank-you letters for <b>' || html_escape(l.title) || '</b>.</p><p>Open the Admin page, then Thank-you card orders, and press <b>Send with Lob</b>.</p>',
        'square-paid');
    end if;
  end if;
  return 'ok';
end $$;
revoke all on function public.square_mark_paid(text, text, int) from public, anon, authenticated;

-- What the webhook saw (admins only): helps when a payment doesn't show up.
create table if not exists public.square_webhook_log (
  id bigserial primary key, at timestamptz not null default now(), event_type text, result text, detail text);
alter table public.square_webhook_log enable row level security;
drop policy if exists "admins see webhook log" on public.square_webhook_log;
create policy "admins see webhook log" on public.square_webhook_log for select to authenticated using (public.is_admin());
