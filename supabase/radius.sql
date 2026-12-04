-- Hometown Match: businesses choose how far they'll give (10 to 100 miles from their ZIP).
-- Run AFTER alerts.sql, then load supabase/zip_codes_data.sql (every US ZIP, from zips.txt). Safe to run again.
--   Alerts: a business with a ZIP and a distance gets alerts for fundraisers within that distance.
--   Without a distance, alerts still match by town name as before.
-- Where a fundraiser is: its organization's ZIP (page or mailing address), else its town name
-- ("Warrington" or "Warrington, PA"; a name in several states uses the one closest to the business).
-- A fundraiser in the business's own town always matches. Townships without their own post office
-- (e.g. Warwick Township, PA) can only be placed by the organization's ZIP.

create table if not exists public.zip_codes (
  zip   text primary key,
  lat   double precision not null,
  lng   double precision not null,
  city  text not null,
  state text not null
);
create index if not exists zip_codes_city on public.zip_codes (lower(city));
alter table public.zip_codes enable row level security;
drop policy if exists "anyone reads zips" on public.zip_codes;
create policy "anyone reads zips" on public.zip_codes for select to anon, authenticated using (true);

alter table public.business_prefs add column if not exists zip text check (zip ~ '^\d{5}$');
alter table public.business_prefs add column if not exists radius_mi int check (radius_mi between 1 and 100);

create or replace function public.hm_miles(a_lat float8, a_lng float8, b_lat float8, b_lng float8) returns float8
language sql immutable as $$
  select 7917.5 * asin(least(1, sqrt(sin(radians(b_lat - a_lat) / 2) ^ 2
         + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(radians(b_lng - a_lng) / 2) ^ 2)))
$$;

-- Miles from a point to a fundraiser (by its organization's ZIP, else its town). Null if we can't place it.
create or replace function public.miles_to_listing(p_owner uuid, p_town text, p_lat float8, p_lng float8) returns float8
language sql stable security definer set search_path = public as $$
  with z as (
    select left(coalesce(
      (select zip from org_profiles where owner = p_owner and zip ~ '^\d{5}'),
      (select zip from mailing_addresses where owner = p_owner and zip ~ '^\d{5}')), 5) as zip),
  t as (
    select lower(regexp_replace(trim(split_part(coalesce(p_town, ''), ',', 1)), '\s+(township|twp\.?|borough|boro)$', '', 'i')) as town,
           upper(trim(split_part(coalesce(p_town, ''), ',', 2))) as st)
  select min(public.hm_miles(p_lat, p_lng, c.lat, c.lng))
    from zip_codes c, z, t
   where (z.zip is not null and c.zip = z.zip)
      or (z.zip is null and t.town <> '' and lower(c.city) = t.town and (t.st = '' or c.state = t.st))
$$;
grant execute on function public.hm_miles(float8, float8, float8, float8), public.miles_to_listing(uuid, text, float8, float8) to anon, authenticated;

-- Alerts: match by distance when the business set one.
do $$
declare src text;
begin
  src := pg_get_functiondef('public.send_business_alerts()'::regprocedure);
  if src not like '%miles_to_listing%' then
    src := replace(src, 'select p.* from business_prefs p', 'select p.* from business_prefs p left join zip_codes bz on bz.zip = p.zip');
    src := replace(src, 'and (p.town = '''' or lower(trim(p.town)) = lower(trim(new.town)))',
      'and (case when p.radius_mi is not null and bz.zip is not null'
      || ' then (lower(trim(p.town)) = lower(trim(new.town)) or coalesce(public.miles_to_listing(new.owner, new.town, bz.lat, bz.lng) <= p.radius_mi, false))'
      || ' else (p.town = '''' or lower(trim(p.town)) = lower(trim(new.town))) end)');
    if src not like '%miles_to_listing%' then raise exception 'send_business_alerts looks different than expected; not changed'; end if;
    execute src;
  end if;
end $$;

-- The ZIP each organization is in (from its page, else its mailing address), for the fundraiser distance filter.
-- Only the ZIP is shared, never the street address.
create or replace function public.org_zips() returns table (owner uuid, zip text)
language sql stable security definer set search_path = public as $$
  select l.owner, left(coalesce(
           (select o.zip from org_profiles o where o.owner = l.owner and o.zip ~ '^\d{5}'),
           (select m.zip from mailing_addresses m where m.owner = l.owner and m.zip ~ '^\d{5}')), 5)
    from (select distinct owner from listings) l
$$;
grant execute on function public.org_zips() to anon, authenticated;
