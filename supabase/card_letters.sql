-- Hometown Match: mailed thank-yous are letters, $3.50 each (printing and postage included). Run AFTER card_orders.sql
-- and mailing_list_purchase.sql. Safe to run again. Older postcard/folded orders keep their style and price.
alter table public.card_orders drop constraint if exists card_orders_style_check;
alter table public.card_orders add constraint card_orders_style_check check (style in ('letter', 'postcard', 'folded'));

create or replace function public.card_prices() returns jsonb language sql immutable as $$
  select '{"letter": 3.50, "minimum": 25, "csv": 19.99}'::jsonb
$$;
grant execute on function public.card_prices() to anon, authenticated;

do $$
declare src text;
begin
  src := pg_get_functiondef('public.request_mailed_cards(uuid,text,text)'::regprocedure);
  src := replace(src, 'if p_style not in (''postcard'', ''folded'') then raise exception ''Pick a card style''; end if;',
                      'p_style := ''letter'';');
  src := replace(src, 'label := case p_style when ''postcard'' then ''Thank-you postcards'' else ''Folded cards in envelopes'' end;',
                      'label := ''Thank-you letters'';');
  src := replace(src, 'then download the mailing list from the fundraiser''''s thank-you panel and send it to the printer.',
                      'then mark the order Paid on the Admin page and download the letters CSV.');
  src := replace(src, 'Your cards are printed and mailed once it''''s paid.', 'Your letters are printed and mailed once it''''s paid.');
  execute src;
end $$;
