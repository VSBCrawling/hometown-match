-- Hometown Match: send a paid thank-you card order straight to Lob (https://lob.com), one card per business,
-- each one personalized with that business's name and what it gave. Run AFTER card_orders.sql and
-- mailing_list_purchase.sql. Safe to run again.
--
-- Setup (once, in the Supabase SQL editor; never paste keys anywhere else):
--   select vault.create_secret('test_xxxxxxxx', 'lob_api_key');   -- start with your TEST key: nothing is printed or charged
--   later, to go live:  select vault.update_secret((select id from vault.secrets where name = 'lob_api_key'), 'live_xxxxxxxx');
--   optional: select vault.create_secret('marketing', 'lob_use_type');  -- default is 'operational' (thank-you notes)
--
-- Admins then use Admin -> Thank-you card orders -> "Send with Lob" on a paid order.
-- Lob has no folded cards: "postcard" orders go as 4x6 postcards, "folded" orders as larger 6x9 postcards.
-- The message's {business} and {gift} are filled in for each card; if {gift} isn't used, a "Your gift" line is added.

create table if not exists public.lob_sends (
  id         bigserial primary key,
  order_id   uuid not null references public.card_orders(id) on delete cascade,
  pledge_id  uuid,
  business   text,
  gift       text,
  request_id bigint,
  test_mode  boolean,
  created_at timestamptz not null default now()
);
create index if not exists lob_sends_order on public.lob_sends (order_id);
alter table public.lob_sends enable row level security;
drop policy if exists "admins see lob sends" on public.lob_sends;
create policy "admins see lob sends" on public.lob_sends for select to authenticated using (public.is_admin());

create or replace function public.lob_fill(p_text text, p_business text, p_gift text) returns text
language sql immutable as $$
  select replace(replace(html_escape(p_text), '{business}', html_escape(coalesce(p_business, 'friend'))),
                 '{gift}', html_escape(coalesce(nullif(p_gift, ''), 'your gift')))
$$;

-- Card art. Sizes include Lob's 1/8" bleed. The back keeps text on the left; Lob prints the address on the right.
create or replace function public.lob_front(p_org text, p_big boolean) returns text language sql immutable as $$
  select '<html><head><meta charset="UTF-8"><link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap" rel="stylesheet"><style>'
    || '*{margin:0;padding:0;box-sizing:border-box}body{width:' || case when p_big then '9.25in;height:6.25in' else '6.25in;height:4.25in' end || '}'
    || '.f{width:100%;height:100%;background:#0a5cff;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:Arial,sans-serif;padding:.5in}'
    || '.t{font-family:Caveat,cursive;font-size:' || case when p_big then '96px' else '72px' end || ';line-height:1}'
    || '.c{font-size:' || case when p_big then '56px' else '40px' end || ';margin-bottom:10px}'
    || '.o{font-size:' || case when p_big then '22px' else '16px' end || ';margin-top:14px;opacity:.95;font-weight:bold}</style></head><body><div class="f">'
    || '<div class="c">🏆</div><div class="t">Thank you!</div><div class="o">from ' || html_escape(p_org) || '</div></div></body></html>'
$$;

create or replace function public.lob_back(p_message text, p_business text, p_gift text, p_org text, p_big boolean) returns text
language sql immutable as $$
  select '<html><head><meta charset="UTF-8"><style>'
    || '*{margin:0;padding:0;box-sizing:border-box}body{width:' || case when p_big then '9.25in;height:6.25in' else '6.25in;height:4.25in' end || ';font-family:Arial,sans-serif;color:#101828}'
    || '.m{position:absolute;left:.3in;top:.3in;width:' || case when p_big then '4.6in' else '2.85in' end || ';bottom:.3in;font-size:' || case when p_big then '13px' else '9.5px' end || ';line-height:1.4;white-space:pre-line;overflow:hidden}'
    || '.g{margin-top:8px;font-weight:bold;color:#0a5cff}.s{margin-top:8px;color:#5d6b82}</style></head><body><div class="m">'
    || public.lob_fill(p_message, p_business, p_gift)
    || case when p_message like '%{gift}%' or coalesce(p_gift, '') = '' then '' else '<div class="g">Your gift: ' || html_escape(p_gift) || '</div>' end
    || '<div class="s">' || html_escape(p_org) || ' · hometownmatch.org</div></div></body></html>'
$$;

-- Admin: send every card in a paid order to Lob. Skips businesses already sent (or still sending) for this order,
-- so it's safe to press again after fixing an address. Returns how many were sent now.
create or replace function public.admin_lob_send(p_order uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare o record; l record; r record; key text; ut text; big boolean; req bigint; n int := 0; auth_h text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select decrypted_secret into key from vault.decrypted_secrets where name = 'lob_api_key' limit 1;
  if key is null then raise exception 'Add your Lob API key to Vault as lob_api_key first (see supabase/lob.sql)'; end if;
  select decrypted_secret into ut from vault.decrypted_secrets where name = 'lob_use_type' limit 1;
  select * into o from card_orders where id = p_order;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status not in ('paid', 'mailed') then raise exception 'Mark the order paid first'; end if;
  select * into l from listings where id = o.listing_id;
  big := o.style = 'folded';
  auth_h := 'Basic ' || replace(encode(convert_to(key || ':', 'utf8'), 'base64'), E'\n', '');
  for r in select * from public.thank_you_mailing_list(o.listing_id) m where m.has_address loop
    if exists (select 1 from lob_sends s left join net._http_response h on h.id = s.request_id
                where s.order_id = p_order and s.pledge_id = r.pledge_id
                  and (h.id is null or h.status_code between 200 and 299)) then continue; end if;
    if r.from_line1 is null then raise exception 'The organization has no mailing address (return address) yet'; end if;
    select net.http_post(
      url := 'https://api.lob.com/v1/postcards',
      headers := jsonb_build_object('Authorization', auth_h, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'description', left('Thank-you: ' || r.business || ' / ' || l.title, 255),
        'to', jsonb_strip_nulls(jsonb_build_object('name', left(r.business, 40), 'company', left(r.attn, 40),
                'address_line1', r.line1, 'address_line2', r.line2, 'address_city', r.city, 'address_state', r.state,
                'address_zip', r.zip, 'address_country', 'US')),
        'from', jsonb_strip_nulls(jsonb_build_object('name', left(r.from_org, 40), 'address_line1', r.from_line1, 'address_line2', r.from_line2,
                'address_city', r.from_city, 'address_state', r.from_state, 'address_zip', r.from_zip, 'address_country', 'US')),
        'front', public.lob_front(r.from_org, big),
        'back', public.lob_back(o.message, r.business, r.gift, r.from_org, big),
        'size', case when big then '6x9' else '4x6' end,
        'use_type', coalesce(ut, 'operational'),
        'metadata', jsonb_build_object('order', p_order::text, 'pledge', r.pledge_id::text)),
      timeout_milliseconds := 20000
    ) into req;
    insert into lob_sends (order_id, pledge_id, business, gift, request_id, test_mode)
      values (p_order, r.pledge_id, r.business, r.gift, req, key like 'test%');
    n := n + 1;
  end loop;
  if n > 0 and key like 'live%' then update card_orders set status = 'mailed' where id = p_order; end if;
  return n;
end $$;
revoke all on function public.admin_lob_send(uuid) from public, anon;
grant execute on function public.admin_lob_send(uuid) to authenticated;

-- Admin: what Lob said for each card (latest try per business).
create or replace function public.admin_lob_results(p_order uuid)
returns table (business text, gift text, test_mode boolean, sent_at timestamptz, state text, lob_id text, detail text)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select distinct on (s.pledge_id) s.business, s.gift, s.test_mode, s.created_at,
         case when h.id is null then 'sending' when h.status_code between 200 and 299 then 'accepted' else 'failed' end,
         case when h.status_code between 200 and 299 then (h.content::jsonb ->> 'id') end,
         case when h.id is null then null
              when h.status_code between 200 and 299 then 'Expected delivery ' || coalesce(h.content::jsonb ->> 'expected_delivery_date', '?')
              else coalesce((h.content::jsonb -> 'error' ->> 'message'), h.error_msg, 'HTTP ' || h.status_code) end
    from lob_sends s left join net._http_response h on h.id = s.request_id
   where s.order_id = p_order
   order by s.pledge_id, s.created_at desc;
end $$;
revoke all on function public.admin_lob_results(uuid) from public, anon;
grant execute on function public.admin_lob_results(uuid) to authenticated;

-- Admin: one row per business for Lob's CSV upload: its address and its own letter, naming what it gave.
drop function if exists public.admin_lob_csv(uuid);
create function public.admin_lob_csv(p_order uuid)
returns table (name text, company text, address_line1 text, address_line2 text, address_city text, address_state text, address_zip text,
               address_country text, gift text, fundraiser text, message text, from_name text, from_address_line1 text, from_address_line2 text,
               from_address_city text, from_address_state text, from_address_zip text)
language plpgsql security definer set search_path = public as $$
declare o record; t text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into o from card_orders where id = p_order;
  select title into t from listings where id = o.listing_id;
  return query
  select m.business, m.attn, m.line1, m.line2, m.city, m.state, m.zip, 'US'::text, m.gift, t,
         replace(replace(o.message, '{business}', coalesce(m.business, 'friend')), '{gift}', coalesce(nullif(m.gift, ''), 'your gift'))
           || case when o.message like '%{gift}%' or coalesce(m.gift, '') = '' then '' else E'\n\nYour gift: ' || m.gift end,
         m.from_org, m.from_line1, m.from_line2, m.from_city, m.from_state, m.from_zip
    from public.thank_you_mailing_list(o.listing_id) m where m.has_address;
end $$;
revoke all on function public.admin_lob_csv(uuid) from public, anon;
grant execute on function public.admin_lob_csv(uuid) to authenticated;
