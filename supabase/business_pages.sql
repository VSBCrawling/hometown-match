-- Hometown Match: shareable business pages (hometownmatch.org/b/<name>/) with a short thank-you message.
-- Needs business_profile.sql. Safe to run again. A page is private until the business turns on "Show my page on the web".
alter table public.business_profiles add column if not exists slug text;
alter table public.business_profiles add column if not exists page_public boolean not null default false;
create unique index if not exists business_profiles_slug on public.business_profiles (slug) where slug is not null;

-- The address in the page's web link: the business name, made URL-safe, with -2, -3 ... if taken. Set once, when the page is first shown.
create or replace function public.bp_make_slug() returns trigger
language plpgsql set search_path = public as $$
declare base text; s text; i int := 1;
begin
  if new.page_public and new.slug is null then
    base := trim(both '-' from regexp_replace(lower(coalesce(new.name, 'business')), '[^a-z0-9]+', '-', 'g'));
    if base = '' then base := 'business'; end if;
    s := base;
    while exists (select 1 from business_profiles b where b.slug = s and b.owner <> new.owner) loop i := i + 1; s := base || '-' || i; end loop;
    new.slug := s;
  end if;
  return new;
end $$;
drop trigger if exists bp_make_slug on public.business_profiles;
create trigger bp_make_slug before insert or update on public.business_profiles for each row execute function public.bp_make_slug();
