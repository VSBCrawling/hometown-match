-- Hometown Match: a Monday-morning summary email for organizers.
-- Run AFTER thank_yous.sql. Supabase > SQL Editor > New query > paste > Run. Safe to run again.
-- Uses pg_cron (Supabase: Database > Extensions > pg_cron, or the "create extension" line below).

create table if not exists public.summary_optout (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.summary_optout enable row level security;
drop policy if exists "own summary setting" on public.summary_optout;
create policy "own summary setting" on public.summary_optout for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Builds the summary for one organization (null when there is nothing worth sending).
create or replace function public.org_week_summary(p_owner uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare site text; h text := ''; r record; n int; v numeric; sec text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');

  -- New pledges this week
  select count(*), coalesce(sum(p.amount), 0) into n, v
    from pledges p join listings l on l.id = p.listing_id
   where l.owner = p_owner and p.created_at > now() - interval '7 days';
  if n > 0 then
    sec := '';
    for r in select p.org, p.item, p.tier_name, p.amount, l.title from pledges p join listings l on l.id = p.listing_id
              where l.owner = p_owner and p.created_at > now() - interval '7 days' order by p.created_at desc limit 10 loop
      sec := sec || '<li><b>' || html_escape(r.org) || '</b> · ' || html_escape(r.title)
        || coalesce(' · ' || html_escape(nullif(coalesce(r.tier_name, r.item), '')), '')
        || case when r.amount > 0 then ' · $' || to_char(r.amount, 'FM999,999,990') else '' end || '</li>';
    end loop;
    h := h || '<h3 style="margin:18px 0 6px">🎉 ' || n || ' new pledge' || case when n = 1 then '' else 's' end
      || case when v > 0 then ' worth $' || to_char(v, 'FM999,999,990') else '' end || '</h3><ul style="margin:0;padding-left:20px">' || sec || '</ul>';
  end if;

  -- Waiting for an answer
  select count(*) into n from pledges p join listings l on l.id = p.listing_id
   where l.owner = p_owner and l.status <> 'done'
     and not exists (select 1 from pledge_decisions d where d.pledge_id = p.id)
     and not exists (select 1 from confirmations c where c.pledge_id = p.id);
  if n > 0 then h := h || '<p>⏳ <b>' || n || ' pledge' || case when n = 1 then '' else 's' end || ' waiting for your answer.</b> Accept or decline so businesses know where they stand.</p>'; end if;

  -- Accepted but not received yet
  select count(*) into n from pledges p join listings l on l.id = p.listing_id
   where l.owner = p_owner and l.status <> 'done'
     and exists (select 1 from pledge_decisions d where d.pledge_id = p.id and d.status = 'accepted')
     and not exists (select 1 from confirmations c where c.pledge_id = p.id);
  if n > 0 then h := h || '<p>📦 <b>' || n || ' gift' || case when n = 1 then '' else 's' end || ' still to collect.</b> Mark each one received when it arrives.</p>'; end if;

  -- Received but not thanked
  select count(*) into n from pledges p join listings l on l.id = p.listing_id
   where l.owner = p_owner and exists (select 1 from confirmations c where c.pledge_id = p.id)
     and not exists (select 1 from thank_yous t where t.pledge_id = p.id)
     and p.created_at > now() - interval '120 days';
  if n > 0 then h := h || '<p>💌 <b>' || n || ' business' || case when n = 1 then '' else 'es' end || ' not thanked yet.</b> Use “Thank supporters” on your dashboard.</p>'; end if;

  -- Families waiting
  select count(*) into n from memberships where org_owner = p_owner and status = 'pending';
  if n > 0 then h := h || '<p>👪 <b>' || n || ' famil' || case when n = 1 then 'y' else 'ies' end || ' asking to volunteer.</b></p>'; end if;

  -- Upcoming events in the next 30 days, with open volunteer spots
  sec := '';
  for r in select l.title, l.event_date,
                  (select coalesce(sum(greatest(0, (s->>'spots')::int)), 0) from jsonb_array_elements(coalesce(l.shifts, '[]'::jsonb)) s where (s->>'spots') ~ '^[0-9]+$') as spots,
                  (select count(*) from signups g where g.listing_id = l.id) as filled
             from listings l
            where l.owner = p_owner and l.kind = 'event' and l.status <> 'done'
              and l.event_date between current_date and current_date + 30
            order by l.event_date limit 5 loop
    sec := sec || '<li><b>' || html_escape(r.title) || '</b> · ' || to_char(r.event_date, 'Dy Mon FMDD')
      || ' (' || (r.event_date - current_date) || ' days)'
      || case when r.spots > r.filled then ' · ' || (r.spots - r.filled) || ' volunteer spot' || case when r.spots - r.filled = 1 then '' else 's' end || ' open' else '' end || '</li>';
  end loop;
  if sec <> '' then h := h || '<h3 style="margin:18px 0 6px">📅 Coming up</h3><ul style="margin:0;padding-left:20px">' || sec || '</ul>'; end if;

  if h = '' then return null; end if;
  return h;
end $$;
revoke all on function public.org_week_summary(uuid) from public, anon, authenticated;

-- Sends this week's summaries: one email per person, covering every organization they chair or help run.
-- Called by the schedule below; returns how many emails went out.
-- For a test, pass one email address: select public.send_weekly_summaries('you@example.com');
drop function if exists public.send_weekly_summaries();
create or replace function public.send_weekly_summaries(p_only_email text default null) returns int
language plpgsql security definer set search_path = public as $$
declare u record; o record; part text; body text; names text[]; n int := 0;
begin
  for u in select distinct a.id, a.email from auth.users a
            where a.email is not null and (p_only_email is null or lower(a.email) = lower(trim(p_only_email))) and not exists (select 1 from summary_optout x where x.user_id = a.id)
              and exists (select 1 from listings l where l.kind <> 'offer'
                            and (l.owner = a.id
                                 or l.owner in (select g.id from organizations g where g.created_by = a.id)
                                 or l.owner in (select c.chair from co_organizers c where c.member = a.id))) loop
    body := ''; names := '{}';
    for o in select distinct l.owner, coalesce(public.org_display_name(l.owner), 'Your organization') as name from listings l
              where l.kind <> 'offer' and (l.status <> 'done' or l.created_at > now() - interval '60 days')
                and (l.owner = u.id
                     or l.owner in (select g.id from organizations g where g.created_by = u.id)
                     or l.owner in (select c.chair from co_organizers c where c.member = u.id))
              order by 2 loop
      part := public.org_week_summary(o.owner);
      continue when part is null;
      names := names || o.name;
      body := body || '<div style="border-top:2px solid #0b1e4a;margin-top:22px;padding-top:6px"><h2 style="margin:0;font-size:20px">'
        || html_escape(o.name) || '</h2>' || part || '</div>';
    end loop;
    continue when body = '';
    perform public.send_simple_email(u.email, null,
      'Your week on Hometown Match: ' || case when cardinality(names) = 1 then names[1] else cardinality(names) || ' organizations' end,
      '<p>Here’s what happened this week' || case when cardinality(names) = 1 then ' for <b>' || html_escape(names[1]) || '</b>' else ' across your organizations' end || '.</p>'
        || body
        || '<p style="margin-top:20px"><a href="' || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'site_url' limit 1), 'https://hometownmatch.org/')
        || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Open your dashboard</a></p>'
        || '<p style="color:#8a94a6;font-size:12px">You get this every Monday when there is something new. Turn it off on your dashboard.</p>',
      null, u.id, 'weekly-summary');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.send_weekly_summaries(text) from public, anon, authenticated;

-- Every Monday at 13:13 UTC: 8:13 am Eastern in winter, 9:13 am in summer.
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('hm-weekly-summary', '13 13 * * 1', 'select public.send_weekly_summaries()');
exception when others then
  raise notice 'Could not schedule the weekly summary (turn on pg_cron under Database > Extensions, then run this again): %', sqlerrm;
end $$;
