-- Hometown Match: event reminders, sent every morning (7:07 am Eastern) by pg_cron.
--   Families: 7 days before and the morning of the event, with the jobs they signed up for (approved sign-ups only).
--   Organizers (chair + co-organizers): 7 days before, with the volunteer roster, open spots, and the items
--   still to pick up from businesses (pledged, not yet marked received), with each business's contact and address.
-- Run AFTER volunteer_approval.sql, admin_moderation.sql and mailing.sql. Safe to run again.
-- Preview without sending:  select public.event_reminder_html('<listing id>', null, 'org-week');
--                           select public.event_reminder_html('<listing id>', '<member id>', 'family-week');

create table if not exists public.event_reminders (
  listing_id uuid not null references public.listings(id) on delete cascade,
  who        uuid not null,
  kind       text not null check (kind in ('family-week', 'family-day', 'org-week')),
  sent_at    timestamptz not null default now(),
  primary key (listing_id, who, kind)
);
alter table public.event_reminders enable row level security;   -- no policies: only the functions below use it

create or replace function public.event_when(l public.listings) returns text
language sql stable as $$
  select concat_ws(' · ', to_char(l.event_date, 'FMDay, FMMonth FMDD'),
           case when l.time ~ '^\d{1,2}:\d{2}' then to_char(l.time::time, 'FMHH12:MI AM') else nullif(l.time, '') end,
           nullif(l.venue, ''))
$$;

create or replace function public.event_reminder_html(p_listing uuid, p_member uuid, p_kind text) returns text
language plpgsql stable security definer set search_path = public as $$
declare l listings; site text; h text; r record; jobs text := ''; n int := 0; org text;
begin
  select * into l from listings where id = p_listing;
  site := public.signup_site();
  org := coalesce(public.org_display_name(l.owner), l.org);
  if p_kind in ('family-week', 'family-day') then
    for r in select coalesce(s->>'job', s->>'role', s->>'name', 'Volunteer') as job, nullif(s->>'time', '') as t
               from signups g join jsonb_array_elements(l.shifts) s on s->>'id' = g.shift_id
              where g.listing_id = p_listing and g.member = p_member and g.status = 'approved' loop
      jobs := jobs || '<li><b>' || html_escape(r.job) || '</b>' || coalesce(' · ' || html_escape(r.t), '') || '</li>';
    end loop;
    if jobs = '' then return null; end if;
    return '<p>' || case when p_kind = 'family-day' then 'Today''s the day! ' else 'Just a reminder: ' end
      || '<b>' || html_escape(l.title) || '</b> with ' || html_escape(org) || ' is '
      || case when p_kind = 'family-day' then 'today' else 'one week away' end || '.</p>'
      || '<p style="font-size:15px"><b>When and where:</b> ' || html_escape(public.event_when(l)) || '</p>'
      || '<p style="margin-bottom:4px"><b>You signed up for:</b></p><ul style="margin-top:0">' || jobs || '</ul>'
      || '<p>Thank you for pitching in! If something came up and you can''t make it, please let the organizers know'
      || coalesce(' (' || html_escape(nullif(l.contact, '')) || ')', '') || ' as soon as you can.</p>'
      || '<p><a href="' || site || '#volunteering" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">See your volunteering</a></p>';
  end if;

  -- Organizers, one week out
  h := '<p><b>' || html_escape(l.title) || '</b> is one week away: ' || html_escape(public.event_when(l)) || '.</p>';
  h := h || '<h3 style="margin:18px 0 6px">Items to pick up from businesses</h3>';
  for r in
    select coalesce(nullif(bp.name, ''), p.org) as biz,
           concat_ws(' · ', case when p.tier_name is not null then p.tier_name || ' sponsor' end,
                     nullif(p.item, '') || case when p.qty > 1 then ' × ' || p.qty else '' end,
                     case when p.amount > 0 then to_char(p.amount, 'FM$999,990') end) as what,
           concat_ws(' · ', nullif(c.contact, ''), nullif(bp.phone, '')) as contact,
           coalesce(nullif(bp.address, ''), concat_ws(', ', nullif(a.line1, ''), nullif(a.city, '')), concat_ws(', ', g.mail_line1, g.mail_city)) as addr
      from pledges p
      left join business_profiles bp on bp.owner = p.owner and not p.manual
      left join pledge_contacts c on c.pledge_id = p.id
      left join mailing_addresses a on a.owner = p.owner and not p.manual
      left join manual_gifts g on g.pledge_id = p.id
     where p.listing_id = p_listing
       and not exists (select 1 from confirmations x where x.pledge_id = p.id)
       and not exists (select 1 from pledge_decisions d where d.pledge_id = p.id and d.status = 'declined')
     order by 1
  loop
    n := n + 1;
    h := h || '<p style="margin:8px 0 0"><b>' || html_escape(r.biz) || '</b>: ' || html_escape(coalesce(nullif(r.what, ''), 'gift'))
      || case when nullif(r.contact, '') is not null then '<br><span style="color:#5d6b82">Contact: ' || html_escape(r.contact) || '</span>' else '' end
      || case when nullif(r.addr, '') is not null then '<br><span style="color:#5d6b82">Address: ' || html_escape(r.addr) || '</span>' else '' end || '</p>';
  end loop;
  if n = 0 then h := h || '<p style="color:#5d6b82">Nothing waiting. Every pledged gift is marked received.</p>';
  else h := h || '<p style="color:#5d6b82;font-size:13px">Mark each gift <b>Received</b> on your dashboard once you have it, so the business gets credit on the thank-you wall.</p>'; end if;

  h := h || '<h3 style="margin:18px 0 6px">Volunteers</h3>';
  for r in
    select coalesce(s->>'job', s->>'role', s->>'name', 'Volunteer') as job, nullif(s->>'time', '') as t,
           coalesce((s->>'spots')::int, 1) as spots,
           (select string_agg(html_escape(g.family), ', ' order by g.family) from signups g where g.listing_id = l.id and g.shift_id = s->>'id' and g.status = 'approved') as who,
           (select count(*) from signups g where g.listing_id = l.id and g.shift_id = s->>'id' and g.status = 'approved') as taken,
           (select count(*) from signups g where g.listing_id = l.id and g.shift_id = s->>'id' and g.status = 'pending') as waiting
      from jsonb_array_elements(coalesce(l.shifts, '[]'::jsonb)) s
  loop
    h := h || '<p style="margin:8px 0 0"><b>' || html_escape(r.job) || '</b>' || coalesce(' · ' || html_escape(r.t), '')
      || ' · ' || r.taken || ' of ' || r.spots || case when r.taken < r.spots then ' <span style="color:#b42318">(' || (r.spots - r.taken) || ' open)</span>' else '' end
      || case when r.waiting > 0 then ' <span style="color:#8a4b00">(' || r.waiting || ' waiting for approval)</span>' else '' end
      || case when r.who is not null then '<br><span style="color:#5d6b82">' || r.who || '</span>' else '' end || '</p>';
  end loop;
  return h || '<p style="margin-top:18px"><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">Open your dashboard</a></p>';
end $$;
revoke all on function public.event_reminder_html(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.send_event_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'America/New_York')::date; l listings; r record; html text; n int := 0;
begin
  for l in select * from listings x
            where x.event_date in (today, today + 7) and coalesce(x.status, 'open') <> 'done'
              and x.kind is distinct from 'offer' and not public.is_hidden(x.owner) loop
    begin
      -- families
      for r in select distinct g.member, min(g.family) as family, u.email
                 from signups g join auth.users u on u.id = g.member
                where g.listing_id = l.id and g.status = 'approved' group by g.member, u.email loop
        if exists (select 1 from event_reminders e where e.listing_id = l.id and e.who = r.member
                     and e.kind = case when l.event_date = today then 'family-day' else 'family-week' end) then continue; end if;
        html := public.event_reminder_html(l.id, r.member, case when l.event_date = today then 'family-day' else 'family-week' end);
        if html is null then continue; end if;
        perform public.send_simple_email(r.email, r.family,
          case when l.event_date = today then 'Today: ' || l.title || ' (your volunteer jobs)' else 'Next week: ' || l.title || ' (your volunteer jobs)' end,
          '<p>Hi ' || html_escape(r.family) || ',</p>' || html, l.id, r.member, 'event-reminder');
        insert into event_reminders (listing_id, who, kind) values (l.id, r.member, case when l.event_date = today then 'family-day' else 'family-week' end);
        n := n + 1;
      end loop;
      -- organizers, one week out
      if l.event_date = today + 7 then
        html := null;
        for r in select * from public.listing_managers(l.id) loop
          if exists (select 1 from event_reminders e where e.listing_id = l.id and e.who = r.id and e.kind = 'org-week') then continue; end if;
          html := coalesce(html, public.event_reminder_html(l.id, null, 'org-week'));
          perform public.send_simple_email(r.email, r.name, 'One week until ' || l.title || ': pickups and volunteers',
            '<p>Hi' || coalesce(' ' || html_escape(r.name), '') || ',</p>' || html, l.id, r.id, 'event-reminder-org');
          insert into event_reminders (listing_id, who, kind) values (l.id, r.id, 'org-week');
          n := n + 1;
        end loop;
      end if;
    exception when others then raise warning 'event reminders for % failed: %', l.id, sqlerrm;
    end;
  end loop;
  return n;
end $$;
revoke all on function public.send_event_reminders() from public, anon, authenticated;

-- Every morning at 12:07 UTC (7:07 am Eastern in winter, 8:07 am in summer)
do $$ begin
  perform cron.schedule('hm-event-reminders', '7 12 * * *', 'select public.send_event_reminders()');
exception when others then
  raise notice 'Could not schedule event reminders (turn on pg_cron, then run this again): %', sqlerrm;
end $$;
