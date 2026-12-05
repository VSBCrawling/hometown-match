-- Hometown Match: reminder emails for invitations nobody has answered yet.
--   Automatic: every invite still pending after 48 hours gets a reminder, then another every 48 hours, at most 3.
--   Admins: a "Remind" button on each pending invite (Admin > pending list) sends one right away.
-- Run AFTER pending_cleanup.sql. Safe to run again.

create table if not exists public.invite_reminders (
  kind       text not null,
  invite_id  uuid not null,
  n          int not null default 0,
  last_sent  timestamptz,
  primary key (kind, invite_id)
);
alter table public.invite_reminders enable row level security;   -- no policies: only the functions below use it

-- Every invitation still waiting (the people being invited, not family requests waiting on an organizer).
create or replace function public.pending_invite_rows()
returns table (kind text, id uuid, name text, email text, org text, title text, listing_id uuid, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select 'organizer'::text, i.id, i.name, i.email, i.org, null::text, null::uuid, i.created_at
    from organizer_invites i where i.claimed_by is null
  union all
  select 'co-organizer', c.id, c.name, c.email, public.org_display_name(c.chair), null, null, c.created_at
    from co_organizers c where c.member is null
  union all
  select 'business', e.id, e.business_name, e.email, coalesce(public.org_display_name(l.owner), l.org), l.title, l.id, e.created_at
    from email_invites e join listings l on l.id = e.listing_id
   where e.claimed_by is null and coalesce(l.status, 'open') <> 'done'
  union all
  select 'business on site', v.id, coalesce(bp.name, b.email::text), b.email::text, coalesce(public.org_display_name(l.owner), l.org), l.title, l.id, v.created_at
    from invitations v join listings l on l.id = v.listing_id
    left join business_profiles bp on bp.owner = v.business
    left join auth.users b on b.id = v.business
   where not exists (select 1 from pledges p where p.listing_id = v.listing_id and p.owner = v.business)
     and coalesce(l.status, 'open') <> 'done'
  union all
  select 'family', f.id, f.family_name, f.email, public.org_display_name(f.org_owner), null, null, f.created_at
    from family_invites f where f.claimed_by is null
$$;
revoke all on function public.pending_invite_rows() from public, anon, authenticated;

-- Send one reminder. Returns false if the invite was answered or removed.
create or replace function public.send_invite_reminder(p_kind text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record; site text; subj text; msg text; link text; btn text;
begin
  select * into r from public.pending_invite_rows() x where x.kind = p_kind and x.id = p_id;
  if r.id is null or r.email is null then return false; end if;
  site := coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'site_url' limit 1), 'https://hometownmatch.org/');
  if right(site, 1) <> '/' then site := site || '/'; end if;
  r.org := coalesce(r.org, 'A local organization');
  if p_kind = 'organizer' then
    subj := 'Reminder: you''re invited to fundraise on Hometown Match';
    msg := 'You''re invited to run fundraisers' || coalesce(' for <b>' || html_escape(nullif(r.org, 'A local organization')) || '</b>', '') || ' on Hometown Match: post what you need, and local businesses pledge in a few taps.';
    link := site || '#signup-organizer'; btn := 'Accept the invitation';
  elsif p_kind = 'co-organizer' then
    subj := 'Reminder: join ' || r.org || ' as a co-organizer';
    msg := '<b>' || html_escape(r.org) || '</b> added you as a co-organizer on Hometown Match. Sign up (or sign in) as an <b>Organizer</b> with this email address and you''ll join the team automatically.';
    link := site || '#signup-organizer'; btn := 'Join the team';
  elsif p_kind = 'business' then
    subj := 'Reminder: ' || r.org || ' would love your help with ' || r.title;
    msg := '<b>' || html_escape(r.org) || '</b> invited your business to support <b>' || html_escape(r.title) || '</b> on Hometown Match. It''s free, and every gift is thanked publicly on the thank-you wall.';
    link := site || '#signup-business'; btn := 'See what they need';
  elsif p_kind = 'business on site' then
    subj := 'Reminder: ' || r.org || ' invited you to help with ' || r.title;
    msg := '<b>' || html_escape(r.org) || '</b> invited your business to support <b>' || html_escape(r.title) || '</b>. Pledging takes a few taps.';
    link := site || '#l-' || r.listing_id; btn := 'See the fundraiser';
  else
    subj := 'Reminder: ' || r.org || ' invited your family to volunteer';
    msg := '<b>' || html_escape(r.org) || '</b> invited your family to volunteer at their fundraisers on Hometown Match. Sign up as a <b>Family</b> with this email address to join.';
    link := site || '#signup-family'; btn := 'Join as a family';
  end if;
  perform public.send_simple_email(r.email, coalesce(r.name, r.email), subj,
    '<p>Hi' || coalesce(' ' || html_escape(r.name), '') || ',</p><p>' || msg || '</p>'
      || '<p><a href="' || link || '" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">' || btn || '</a></p>'
      || '<p style="color:#5d6b82;font-size:13px">Just a friendly reminder. If you''re not interested, you can ignore this email.</p>',
    r.listing_id, null, 'invite-reminder');
  insert into invite_reminders (kind, invite_id, n, last_sent) values (p_kind, p_id, 1, now())
    on conflict (kind, invite_id) do update set n = invite_reminders.n + 1, last_sent = now();
  return true;
end $$;
revoke all on function public.send_invite_reminder(text, uuid) from public, anon, authenticated;

-- Automatic: pending 48+ hours, last reminder 48+ hours ago, fewer than 3 reminders so far.
create or replace function public.send_invite_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select x.kind, x.id from public.pending_invite_rows() x
             left join invite_reminders m on m.kind = x.kind and m.invite_id = x.id
            where x.created_at < now() - interval '48 hours'
              and (m.last_sent is null or m.last_sent < now() - interval '48 hours')
              and coalesce(m.n, 0) < 3
            limit 100 loop
    begin
      if public.send_invite_reminder(r.kind, r.id) then n := n + 1; end if;
    exception when others then raise warning 'invite reminder failed: %', sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.send_invite_reminders() from public, anon, authenticated;

-- Admin: send a reminder now.
create or replace function public.admin_remind_invite(p_kind text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return public.send_invite_reminder(p_kind, p_id);
end $$;
revoke all on function public.admin_remind_invite(text, uuid) from public, anon;
grant execute on function public.admin_remind_invite(text, uuid) to authenticated;

-- Admin: how many reminders each pending invite has had.
create or replace function public.admin_invite_reminders() returns table (kind text, invite_id uuid, n int, last_sent timestamptz)
language sql stable security definer set search_path = public as $$
  select kind, invite_id, n, last_sent from invite_reminders where public.is_admin()
$$;
revoke all on function public.admin_invite_reminders() from public, anon;
grant execute on function public.admin_invite_reminders() to authenticated;

-- Check every hour (sends only what's due).
do $$ begin
  perform cron.schedule('hm-invite-reminders', '41 * * * *', 'select public.send_invite_reminders()');
exception when others then
  raise notice 'Could not schedule invite reminders (turn on pg_cron, then run this again): %', sqlerrm;
end $$;
