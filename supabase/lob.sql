-- Hometown Match: send a paid thank-you letter order straight to Lob (https://lob.com), one letter per business,
-- each one personalized with that business's name and what it gave. Run AFTER card_orders.sql and
-- mailing_list_purchase.sql. Safe to run again.
--
-- Setup (once, in the Supabase SQL editor; never paste keys anywhere else):
--   select vault.create_secret('test_xxxxxxxx', 'lob_api_key');   -- start with your TEST key: nothing is printed or charged
--   later, to go live:  select vault.update_secret((select id from vault.secrets where name = 'lob_api_key'), 'live_xxxxxxxx');
--   optional: select vault.create_secret('marketing', 'lob_use_type');  -- default is 'operational' (thank-you notes)
--
-- Admins then use Admin -> Thank-you card orders -> "Send with Lob" on a paid order.
-- Letters: one page, black and white, single-sided, the message in a handwriting font (Patrick Hand), USPS Standard mail, in Lob's window envelope with the organization's return address.
-- The message's {business} and {gift} are filled in for each letter; if {gift} isn't used, a "Your gift" line is added.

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

-- The letter (8.5x11, one page). The organization's logo is the letterhead (top right). Lob can't print .webp images,
-- so a .webp logo (uploaded before logos were saved as PNG) shows the organization's name instead. Lob prints the recipient's address at the top of the page (address_placement
-- top_first_page), so the letter body starts below it.
drop function if exists public.lob_letter_html(text, text, text, text, text);
create or replace function public.lob_letter_html(p_message text, p_business text, p_gift text, p_org text, p_logo text, p_font text default null) returns text
language sql immutable as $$
  select '<html><head><meta charset="UTF-8">'
    || case when p_font is not null then '<link href="https://fonts.googleapis.com/css2?family=' || replace(p_font, ' ', '+') || '&display=block" rel="stylesheet">' else '' end
    || '<style>'
    || '@page{size:8.5in 11in;margin:0}*{box-sizing:border-box}body{margin:0;width:8.5in;height:11in;font-family:Georgia,serif;color:#101828}'
    || '.p{position:absolute;left:.85in;right:.85in;top:3.9in;bottom:.7in;font-size:13pt;line-height:1.5;overflow:hidden}'
    || '.h{position:absolute;right:.6in;top:.5in;width:3.2in;height:2.6in;display:flex;align-items:flex-start;justify-content:flex-end;font-family:Arial,sans-serif}'
    || '.h img{max-width:3.2in;max-height:2.2in;object-fit:contain;display:block}.h b{font-size:16pt;color:#101828;text-align:right}'
    || case when p_font is not null then '.m{font-family:''' || replace(p_font, '''', '') || ''',cursive;font-size:' || case when p_font in ('Caveat', 'Reenie Beanie', 'Nothing You Could Do') then '19pt' else '15pt' end || ';line-height:1.45;color:#1a2b6b}' else '' end
    || '.m{white-space:pre-line}.g{margin-top:14pt;padding:8pt 12pt;border-left:3pt solid #0a5cff;background:#f2f6ff;font-family:Arial,sans-serif;font-size:11pt}'
    || '.f{position:absolute;left:.85in;right:.85in;bottom:.45in;text-align:center;font-family:Arial,sans-serif;font-size:8.5pt;color:#8a94a6}</style></head><body>'
    || '<div class="h">' || case when coalesce(p_logo, '') ~ '^https://' and p_logo !~* '\.webp($|\?)' then '<img src="' || html_escape(p_logo) || '" alt="">'
                                 else '<b>' || html_escape(p_org) || '</b>' end || '</div>'
    || '<div class="p"><div class="m">' || public.lob_fill(p_message, p_business, p_gift) || '</div>'
    || case when p_message like '%{gift}%' or coalesce(p_gift, '') = '' then '' else '<div class="g"><b>Your gift:</b> ' || html_escape(p_gift) || '</div>' end
    || '</div><div class="f">Sent with Hometown Match · hometownmatch.org</div></body></html>'
$$;

-- Admin: send every letter in a paid order to Lob. Skips businesses already sent (or still sending) for this order,
-- so it's safe to press again after fixing an address. Returns how many were sent now.
-- Optional Vault settings: lob_mail_type ('usps_standard' default, or 'usps_first_class'), lob_use_type ('operational' default).
create or replace function public.admin_lob_send(p_order uuid) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare o record; l record; r record; key text; ut text; mt text; logo text; req bigint; n int := 0; auth_h text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select decrypted_secret into key from vault.decrypted_secrets where name = 'lob_api_key' limit 1;
  if key is null then raise exception 'Add your Lob API key to Vault as lob_api_key first (see supabase/lob.sql)'; end if;
  select decrypted_secret into ut from vault.decrypted_secrets where name = 'lob_use_type' limit 1;
  select decrypted_secret into mt from vault.decrypted_secrets where name = 'lob_mail_type' limit 1;
  select * into o from card_orders where id = p_order;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status not in ('paid', 'mailed') then raise exception 'Mark the order paid first'; end if;
  select * into l from listings where id = o.listing_id;
  -- letterhead: the organization's logo, else this fundraiser's own image (lob_letter_html skips .webp files)
  select logo_url into logo from org_profiles where owner = l.owner;
  if coalesce(logo, '') = '' or logo ~* '\.webp($|\?)' then
    logo := case when coalesce(l.image_url, '') !~* '\.webp($|\?)' and l.image_url is not null then l.image_url else logo end;
  end if;
  auth_h := 'Basic ' || replace(encode(convert_to(key || ':', 'utf8'), 'base64'), E'\n', '');
  for r in select * from public.thank_you_mailing_list(o.listing_id) m where m.has_address loop
    if exists (select 1 from lob_sends s left join net._http_response h on h.id = s.request_id
                where s.order_id = p_order and s.pledge_id = r.pledge_id
                  and s.test_mode is not distinct from (key like 'test%')   -- test sends don't count once you're live
                  and (h.id is null or h.status_code between 200 and 299)) then continue; end if;
    if r.from_line1 is null then raise exception 'The organization has no mailing address (return address) yet'; end if;
    select net.http_post(
      url := 'https://api.lob.com/v1/letters',
      headers := jsonb_build_object('Authorization', auth_h, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'description', left('Thank-you: ' || r.business || ' / ' || l.title, 255),
        'to', jsonb_strip_nulls(jsonb_build_object(
                'name', left(case when nullif(trim(r.attn), '') is not null and lower(trim(r.attn)) <> lower(trim(r.business)) then r.attn else r.business end, 40),
                'company', case when nullif(trim(r.attn), '') is not null and lower(trim(r.attn)) <> lower(trim(r.business)) then left(r.business, 40) end,
                'address_line1', r.line1, 'address_line2', nullif(r.line2, ''), 'address_city', r.city, 'address_state', r.state,
                'address_zip', r.zip, 'address_country', 'US')),
        'from', jsonb_strip_nulls(jsonb_build_object('name', left(r.from_org, 40), 'address_line1', r.from_line1, 'address_line2', nullif(r.from_line2, ''),
                'address_city', r.from_city, 'address_state', r.from_state, 'address_zip', r.from_zip, 'address_country', 'US')),
        'file', public.lob_letter_html(o.message, r.business, r.gift, r.from_org, logo, 'Patrick Hand'),
        'color', false,
        'double_sided', false,
        'address_placement', 'top_first_page',
        'mail_type', coalesce(mt, 'usps_standard'),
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
