-- Hometown Match database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It is safe to run again: it creates what is missing and replaces the security rules.

create extension if not exists pgcrypto;

-- ── Listings: events, season sponsorships, needs and offers ────────────────
create table if not exists public.listings (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('event','season','need','offer')),
  org         text not null check (char_length(org) between 1 and 80),
  town        text not null check (char_length(town) between 1 and 60),
  title       text not null check (char_length(title) between 1 and 100),
  details     text not null default '' check (char_length(details) <= 1200),
  contact     text not null check (char_length(contact) between 1 and 120),
  cat         text,
  cats        text[] not null default '{}',
  amount      numeric not null default 0 check (amount >= 0),
  date        date,                -- needed by / sign up by
  event_date  date,
  time        text,
  venue       text,
  perks       text check (char_length(perks) <= 400),
  season      text,
  items       jsonb not null default '[]',   -- wish list [{id,name,cat,qty}]
  shifts      jsonb not null default '[]',   -- volunteer jobs [{id,job,time,spots}]
  tiers       jsonb not null default '[]',   -- sponsor levels [{id,name,price,spots,benefits}]
  status      text not null default 'open' check (status in ('open','done')),
  created_at  timestamptz not null default now()
);

-- ── Pledges from businesses (contact details kept in a separate private table) ──
create table if not exists public.pledges (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  org         text not null check (char_length(org) between 1 and 80),
  cat         text,
  item_id     text,
  item        text,
  qty         int not null default 1 check (qty between 1 and 500),
  tier_id     text,
  tier_name   text,
  amount      numeric not null default 0 check (amount >= 0),
  message     text not null default '' check (char_length(message) <= 600),
  ad          boolean not null default false,
  tagline     text check (char_length(tagline) <= 90),
  website     text check (website is null or website = '' or website like 'https://%'),
  created_at  timestamptz not null default now()
);

create table if not exists public.pledge_contacts (
  pledge_id   uuid primary key references public.pledges(id) on delete cascade,
  contact     text not null check (char_length(contact) between 1 and 120)
);

-- Organizer's "Confirm received": puts a pledge on the supporters wall.
create table if not exists public.confirmations (
  pledge_id   uuid primary key references public.pledges(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ── Families of an organization, and their volunteer sign-ups ─────────────
create table if not exists public.memberships (
  id          uuid primary key default gen_random_uuid(),
  org_owner   uuid not null references auth.users(id) on delete cascade,  -- the organizer
  member      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  family      text not null check (char_length(family) between 1 and 60),
  phone       text check (char_length(phone) <= 40),
  status      text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at  timestamptz not null default now(),
  unique (org_owner, member)
);

create table if not exists public.signups (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings(id) on delete cascade,
  shift_id    text not null,
  member      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  family      text not null check (char_length(family) between 1 and 60),
  created_at  timestamptz not null default now(),
  unique (listing_id, shift_id, member)
);

-- ── Reports of inappropriate posts (read them in Table Editor > reports) ──
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid references public.listings(id) on delete cascade,
  reporter    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason      text not null check (char_length(reason) between 1 and 500),
  created_at  timestamptz not null default now()
);

-- ── Helper functions (run with owner rights so rules can look across tables) ──
create or replace function public.is_listing_owner(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from listings where id = l and owner = auth.uid());
$$;

create or replace function public.is_pledge_listing_owner(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pledges pl join listings l on l.id = pl.listing_id
                 where pl.id = p and l.owner = auth.uid());
$$;

create or replace function public.is_approved_family(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from listings li join memberships m on m.org_owner = li.owner
                 where li.id = l and m.member = auth.uid() and m.status = 'approved');
$$;

-- Public spot counts for volunteer jobs (no names), so everyone sees "2 of 3".
create or replace function public.shift_counts()
returns table (listing_id uuid, shift_id text, n bigint)
language sql stable security definer set search_path = public as $$
  select listing_id, shift_id, count(*) from signups group by 1, 2;
$$;

-- Stop a family signing up for more spots than a job has.
create or replace function public.check_shift_capacity() returns trigger
language plpgsql security definer set search_path = public as $$
declare cap int; taken int;
begin
  select coalesce((s->>'spots')::int, 1) into cap
    from listings l, jsonb_array_elements(l.shifts) s
   where l.id = new.listing_id and s->>'id' = new.shift_id;
  if cap is null then raise exception 'That volunteer job does not exist'; end if;
  select count(*) into taken from signups where listing_id = new.listing_id and shift_id = new.shift_id;
  if taken >= cap then raise exception 'That volunteer job is full'; end if;
  return new;
end $$;
drop trigger if exists signups_capacity on public.signups;
create trigger signups_capacity before insert on public.signups
  for each row execute function public.check_shift_capacity();

-- ── Row level security: who can read and write what ───────────────────────
alter table public.listings        enable row level security;
alter table public.pledges         enable row level security;
alter table public.pledge_contacts enable row level security;
alter table public.confirmations   enable row level security;
alter table public.memberships     enable row level security;
alter table public.signups         enable row level security;
alter table public.reports         enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in
    ('listings','pledges','pledge_contacts','confirmations','memberships','signups','reports')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

-- Listings: anyone can read; signed-in people post; only the poster edits or removes.
create policy "read listings"   on public.listings for select using (true);
create policy "post listings"   on public.listings for insert to authenticated with check (owner = auth.uid());
create policy "edit own"        on public.listings for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "remove own"      on public.listings for delete to authenticated using (owner = auth.uid());

-- Pledges: anyone can read (names, amounts); signed-in people pledge; pledger or organizer can remove.
create policy "read pledges"    on public.pledges for select using (true);
create policy "make pledges"    on public.pledges for insert to authenticated with check (owner = auth.uid());
create policy "withdraw pledge" on public.pledges for delete to authenticated using (owner = auth.uid() or public.is_listing_owner(listing_id));

-- Pledge contact details: only the pledger and the organizer can see them.
create policy "see contact"     on public.pledge_contacts for select to authenticated
  using (exists (select 1 from pledges p where p.id = pledge_id and p.owner = auth.uid()) or public.is_pledge_listing_owner(pledge_id));
create policy "add contact"     on public.pledge_contacts for insert to authenticated
  with check (exists (select 1 from pledges p where p.id = pledge_id and p.owner = auth.uid()));

-- Confirmations: public (they drive the supporters wall); only the organizer confirms.
create policy "read confirmations" on public.confirmations for select using (true);
create policy "confirm"         on public.confirmations for insert to authenticated with check (public.is_pledge_listing_owner(pledge_id));
create policy "unconfirm"       on public.confirmations for delete to authenticated using (public.is_pledge_listing_owner(pledge_id));

-- Memberships: a family sees its own requests; an organizer sees and decides requests to them.
create policy "see memberships" on public.memberships for select to authenticated using (member = auth.uid() or org_owner = auth.uid());
create policy "ask to join"     on public.memberships for insert to authenticated with check (member = auth.uid() and status = 'pending' and org_owner <> auth.uid());
create policy "decide"          on public.memberships for update to authenticated using (org_owner = auth.uid()) with check (org_owner = auth.uid());
create policy "leave or remove" on public.memberships for delete to authenticated using (member = auth.uid() or org_owner = auth.uid());

-- Sign-ups: only approved families of the organizer can sign up; names visible to the organizer and those families.
create policy "see signups"     on public.signups for select to authenticated
  using (member = auth.uid() or public.is_listing_owner(listing_id) or public.is_approved_family(listing_id));
create policy "sign up"         on public.signups for insert to authenticated
  with check (member = auth.uid() and public.is_approved_family(listing_id));
create policy "cancel"          on public.signups for delete to authenticated using (member = auth.uid() or public.is_listing_owner(listing_id));

-- Reports: anyone signed in can report; only you read them, in the Supabase dashboard.
create policy "report"          on public.reports for insert to authenticated with check (reporter = auth.uid());

grant execute on function public.shift_counts() to anon, authenticated;

-- ── Live updates: other people's changes appear without reloading ──────────
do $$ declare t text; begin
  foreach t in array array['listings','pledges','confirmations','memberships','signups'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
