-- Hometown Match: organizers and co-organizers approve or decline volunteer sign-ups.
-- Run AFTER schema.sql, co_organizers.sql and lock_email_functions.sql. Safe to run again.
--   A family's sign-up starts as "waiting". The organizers get an email; any of them can approve or decline.
--   The family gets an email either way. Waiting and approved sign-ups both hold a spot; declined ones free it.
--   Sign-ups made before today stay approved. Organizers who sign themselves up are approved straight away.

alter table public.signups add column if not exists status text not null default 'approved'
  check (status in ('pending', 'approved', 'declined'));
alter table public.signups alter column status set default 'pending';
alter table public.signups add column if not exists decided_at timestamptz;
alter table public.signups add column if not exists decided_by uuid;

-- Families can only sign up as "waiting"; the database decides the rest.
create or replace function public.signup_defaults() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := case when public.is_listing_owner(new.listing_id) then 'approved' else 'pending' end;
  new.decided_at := null; new.decided_by := null;
  return new;
end $$;
drop trigger if exists signups_defaults on public.signups;
create trigger signups_defaults before insert on public.signups for each row execute function public.signup_defaults();

-- Declined sign-ups don't count toward a job's spots.
create or replace function public.check_shift_capacity() returns trigger
language plpgsql security definer set search_path = public as $$
declare cap int; taken int;
begin
  select coalesce((s->>'spots')::int, 1) into cap
    from listings l, jsonb_array_elements(l.shifts) s
   where l.id = new.listing_id and s->>'id' = new.shift_id;
  if cap is null then raise exception 'That volunteer job does not exist'; end if;
  select count(*) into taken from signups
   where listing_id = new.listing_id and shift_id = new.shift_id and status <> 'declined' and id <> new.id;
  if taken >= cap then raise exception 'That volunteer job is full'; end if;
  return new;
end $$;

-- Everyone who runs a fundraiser: the chair (or the organization's creator) and its co-organizers.
create or replace function public.listing_managers(p_listing uuid) returns table (id uuid, email text, name text)
language sql stable security definer set search_path = public as $$
  with o as (select owner from listings where id = p_listing),
  ids as (
    select o.owner as id from o where exists (select 1 from auth.users u where u.id = o.owner)
    union select g.created_by from organizations g, o where g.id = o.owner
    union select c.member from co_organizers c, o where c.chair = o.owner)
  select u.id, u.email::text, p.name from ids join auth.users u on u.id = ids.id left join profiles p on p.id = u.id
$$;
revoke execute on function public.listing_managers(uuid) from public, anon, authenticated;

create or replace function public.signup_site() returns text language sql stable security definer set search_path = public as $$
  select case when right(s, 1) = '/' then s else s || '/' end
    from (select coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'site_url' limit 1), 'https://hometownmatch.org/') s) x
$$;
revoke execute on function public.signup_site() from public, anon, authenticated;

create or replace function public.signup_job(p_listing uuid, p_shift text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(s->>'job', s->>'role', s->>'name', 'a volunteer job')
           || coalesce(' (' || nullif(s->>'time', '') || ')', '')
    from listings l, jsonb_array_elements(l.shifts) s where l.id = p_listing and s->>'id' = p_shift
$$;
revoke execute on function public.signup_job(uuid, text) from public, anon, authenticated;

-- New sign-up: tell the organizers there's someone to approve.
create or replace function public.on_signup_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare l record; m record; job text; site text;
begin
  if new.status <> 'pending' then return new; end if;
  select * into l from listings where id = new.listing_id;
  job := public.signup_job(new.listing_id, new.shift_id); site := public.signup_site();
  for m in select * from public.listing_managers(new.listing_id) where id <> new.member loop
    perform public.send_simple_email(m.email, m.name, 'New volunteer to approve: ' || new.family || ' for ' || l.title,
      '<p>Hi' || coalesce(' ' || html_escape(m.name), '') || ',</p><p><b>' || html_escape(new.family) || '</b> signed up to volunteer for <b>'
        || html_escape(job) || '</b> at <b>' || html_escape(l.title) || '</b>' || coalesce(' on ' || to_char(l.event_date, 'FMDay, FMMonth FMDD'), '') || '.</p>'
        || '<p>Please approve or decline so they know whether they''re on the schedule.</p>'
        || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">Review volunteers</a></p>',
      l.id, m.id, 'signup-pending');
  end loop;
  return new;
exception when others then
  raise warning 'Hometown Match signup email failed: %', sqlerrm; return new;
end $$;
drop trigger if exists signups_notify on public.signups;
create trigger signups_notify after insert on public.signups for each row execute function public.on_signup_created();
revoke execute on function public.signup_defaults(), public.on_signup_created() from public, anon, authenticated;

-- Organizers: approve (true) or decline (false). Emails the family.
create or replace function public.decide_signup(p_id uuid, p_approve boolean) returns text
language plpgsql security definer set search_path = public as $$
declare s record; l record; em text; job text; st text; site text;
begin
  select * into s from signups where id = p_id;
  if s.id is null then raise exception 'That sign-up was cancelled'; end if;
  if not public.is_listing_owner(s.listing_id) then raise exception 'Only this fundraiser''s organizers can do that'; end if;
  st := case when p_approve then 'approved' else 'declined' end;
  if st = s.status then return st; end if;
  if p_approve and s.status = 'declined' then   -- re-approving needs a free spot
    if (select count(*) from signups x where x.listing_id = s.listing_id and x.shift_id = s.shift_id and x.status <> 'declined')
       >= (select coalesce((j->>'spots')::int, 1) from listings, jsonb_array_elements(shifts) j where id = s.listing_id and j->>'id' = s.shift_id)
    then raise exception 'That job is full now. Decline someone else first or add spots.'; end if;
  end if;
  update signups set status = st, decided_at = now(), decided_by = auth.uid() where id = p_id;
  select * into l from listings where id = s.listing_id;
  select email into em from auth.users where id = s.member;
  job := public.signup_job(s.listing_id, s.shift_id); site := public.signup_site();
  if em is not null and s.member <> auth.uid() then
    perform public.send_simple_email(em, s.family,
      case when p_approve then 'You''re on the schedule: ' || l.title else 'About your volunteer sign-up for ' || l.title end,
      '<p>Hi ' || html_escape(s.family) || ',</p>' || case when p_approve
        then '<p>You''re confirmed! ' || html_escape(l.org) || ' approved you for <b>' || html_escape(job) || '</b> at <b>' || html_escape(l.title) || '</b>'
             || coalesce(' on ' || to_char(l.event_date, 'FMDay, FMMonth FMDD'), '') || '. Thank you for pitching in.</p>'
        else '<p>Thank you for offering to help with <b>' || html_escape(job) || '</b> at <b>' || html_escape(l.title) || '</b>. ' || html_escape(l.org)
             || ' has that job covered this time. There may be other jobs that still need people.</p>' end
      || '<p><a href="' || site || '#volunteering" style="color:#0a5cff;font-weight:bold">See your volunteering</a></p>',
      l.id, s.member, 'signup-' || st);
  end if;
  return st;
end $$;
revoke execute on function public.decide_signup(uuid, boolean) from public, anon;
grant execute on function public.decide_signup(uuid, boolean) to authenticated;

-- Spot counts shown to everyone leave out declined sign-ups.
create or replace function public.shift_counts() returns table (listing_id uuid, shift_id text, n bigint)
language sql stable security definer set search_path = public as $$
  select listing_id, shift_id, count(*) from signups where status <> 'declined' group by 1, 2;
$$;
