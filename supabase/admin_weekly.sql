-- Hometown Match: a Monday-morning email to admins about the past 7 days, by organization and then by business.
-- Run AFTER weekly_summary.sql, square.sql and admin_org_members.sql. Safe to run again.
-- Preview without sending:  select public.admin_week_report();
-- Send now:                  select public.send_admin_weekly();

create or replace function public.admin_week_report(p_days int default 7) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => p_days);
  site text; h text; r record; x record; li text; n int;
  money_fmt text := 'FM$999,999,990.00';
begin
  site := coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'site_url' limit 1), 'https://hometownmatch.org/');
  h := '<div style="font-family:Arial,sans-serif;color:#101828;max-width:680px">'
    || '<h2 style="margin:0 0 4px">Hometown Match: the past week</h2><p style="color:#5d6b82;margin:0 0 16px">'
    || to_char(since, 'FMMon FMDD') || ' to ' || to_char(now(), 'FMMon FMDD, YYYY') || '</p>';

  -- Site totals
  select
    (select count(*) from auth.users where created_at > since) as users,
    (select count(*) from auth.users u join profiles p on p.id = u.id where u.created_at > since and p.role = 'organizer') as orgs,
    (select count(*) from auth.users u join profiles p on p.id = u.id where u.created_at > since and p.role = 'business') as biz,
    (select count(*) from auth.users u join profiles p on p.id = u.id where u.created_at > since and p.role = 'family') as fam,
    (select count(*) from listings where created_at > since and kind is distinct from 'offer') as fundraisers,
    (select count(*) from pledges where created_at > since) as pledges,
    (select coalesce(sum(amount), 0) from pledges where created_at > since) as pledged,
    (select count(*) from signups where created_at > since) as signups,
    (select count(*) from thank_yous where sent_at > since) as thanks,
    (select coalesce(sum(amount_cents), 0) / 100.0 from square_payments where status = 'paid' and kind <> 'test' and paid_at > since) as paid
  into r;
  h := h || '<table style="border-collapse:collapse;width:100%;margin-bottom:18px;font-size:14px">'
    || '<tr><td style="padding:6px 0"><b>New accounts</b></td><td>' || r.users || ' (' || r.orgs || case when r.orgs = 1 then ' organizer, ' else ' organizers, ' end || r.biz || case when r.biz = 1 then ' business, ' else ' businesses, ' end || r.fam || case when r.fam = 1 then ' family)' else ' families)' end || '</td></tr>'
    || '<tr><td style="padding:6px 0"><b>New fundraisers</b></td><td>' || r.fundraisers || '</td></tr>'
    || '<tr><td style="padding:6px 0"><b>Pledges</b></td><td>' || r.pledges || ' · ' || to_char(r.pledged, money_fmt) || '</td></tr>'
    || '<tr><td style="padding:6px 0"><b>Volunteer sign-ups</b></td><td>' || r.signups || '</td></tr>'
    || '<tr><td style="padding:6px 0"><b>Thank-yous sent</b></td><td>' || r.thanks || '</td></tr>'
    || '<tr><td style="padding:6px 0"><b>Square payments</b></td><td>' || to_char(r.paid, money_fmt) || '</td></tr></table>';

  -- By organization
  h := h || '<h3 style="border-bottom:2px solid #0a5cff;padding-bottom:4px">Organizations</h3>';
  n := 0;
  for x in
    with o as (
      select l.owner as id from listings l where l.created_at > since and l.kind is distinct from 'offer'
      union select l.owner from pledges p join listings l on l.id = p.listing_id where p.created_at > since
      union select l.owner from signups s join listings l on l.id = s.listing_id where s.created_at > since
      union select org_owner from memberships where created_at > since
      union select l.owner from thank_yous t join listings l on l.id = t.listing_id where t.sent_at > since
      union select l.owner from square_payments sp join listings l on l.id = sp.listing_id where sp.status = 'paid' and sp.paid_at > since
      union select chair from co_organizers where created_at > since)
    select o.id, coalesce(public.org_display_name(o.id), '(no name)') as name,
      (select string_agg(html_escape(title), ', ') from listings where owner = o.id and created_at > since and kind is distinct from 'offer') as new_fr,
      (select count(*) from pledges p join listings l on l.id = p.listing_id where l.owner = o.id and p.created_at > since) as pl,
      (select coalesce(sum(p.amount), 0) from pledges p join listings l on l.id = p.listing_id where l.owner = o.id and p.created_at > since) as pl_amt,
      (select count(*) from signups s join listings l on l.id = s.listing_id where l.owner = o.id and s.created_at > since) as su,
      (select count(*) from memberships where org_owner = o.id and created_at > since) as fam,
      (select count(*) from co_organizers where chair = o.id and created_at > since) as team,
      (select count(*) from thank_yous t join listings l on l.id = t.listing_id where l.owner = o.id and t.sent_at > since) as ty,
      (select coalesce(sum(sp.amount_cents), 0) / 100.0 from square_payments sp join listings l on l.id = sp.listing_id
        where l.owner = o.id and sp.status = 'paid' and sp.paid_at > since) as paid
    from o order by 2
  loop
    n := n + 1;
    li := concat_ws('',
      case when x.new_fr is not null then '<li>New fundraiser: ' || x.new_fr || '</li>' end,
      case when x.pl > 0 then '<li>' || x.pl || ' pledge' || case when x.pl = 1 then '' else 's' end || ' · ' || to_char(x.pl_amt, money_fmt) || '</li>' end,
      case when x.su > 0 then '<li>' || x.su || ' volunteer sign-up' || case when x.su = 1 then '' else 's' end || '</li>' end,
      case when x.fam > 0 then '<li>' || x.fam || ' new famil' || case when x.fam = 1 then 'y' else 'ies' end || '</li>' end,
      case when x.team > 0 then '<li>' || x.team || ' co-organizer' || case when x.team = 1 then '' else 's' end || ' added</li>' end,
      case when x.ty > 0 then '<li>' || x.ty || ' thank-you' || case when x.ty = 1 then '' else 's' end || ' sent</li>' end,
      case when x.paid > 0 then '<li>Paid ' || to_char(x.paid, money_fmt) || ' with Square</li>' end);
    h := h || '<p style="margin:12px 0 2px"><b>' || html_escape(x.name) || '</b></p><ul style="margin:0;padding-left:20px;font-size:14px">' || li || '</ul>';
  end loop;
  if n = 0 then h := h || '<p style="color:#5d6b82">No organization activity.</p>'; end if;

  -- By business
  h := h || '<h3 style="border-bottom:2px solid #0a5cff;padding-bottom:4px;margin-top:22px">Businesses</h3>';
  n := 0;
  for x in
    select coalesce(nullif(bp.name, ''), p.org) as name, bool_or(p.manual) as manual, count(*) as cnt, coalesce(sum(p.amount), 0) as amt,
           string_agg(distinct html_escape(coalesce(public.org_display_name(l.owner), l.org)), ', ') as to_orgs,
           string_agg(html_escape(concat_ws(' · ', case when p.tier_name is not null then p.tier_name || ' sponsor' end, nullif(p.item, ''))), '; ') as gifts
      from pledges p join listings l on l.id = p.listing_id
      left join business_profiles bp on bp.owner = p.owner and not p.manual
     where p.created_at > since
     group by 1 order by 4 desc, 1
  loop
    n := n + 1;
    h := h || '<p style="margin:12px 0 2px"><b>' || html_escape(x.name) || '</b>' || case when x.manual then ' <span style="color:#5d6b82">(entered by organizer)</span>' else '' end || '</p>'
      || '<ul style="margin:0;padding-left:20px;font-size:14px"><li>' || x.cnt || ' pledge' || case when x.cnt = 1 then '' else 's' end || ' · ' || to_char(x.amt, money_fmt)
      || ' to ' || coalesce(x.to_orgs, '?') || '</li>' || case when nullif(x.gifts, '') is not null then '<li>' || x.gifts || '</li>' else '' end || '</ul>';
  end loop;
  for x in select coalesce(bp.name, p.name, u.email::text) as name from auth.users u join profiles p on p.id = u.id
            left join business_profiles bp on bp.owner = u.id where p.role = 'business' and u.created_at > since order by 1 loop
    n := n + 1;
    h := h || '<p style="margin:12px 0 2px"><b>' || html_escape(x.name) || '</b> <span style="color:#5d6b82">joined this week</span></p>';
  end loop;
  if n = 0 then h := h || '<p style="color:#5d6b82">No business activity.</p>'; end if;

  return h || '<p style="margin-top:22px"><a href="' || site || '#admin" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold">Open the Admin page</a></p></div>';
end $$;
revoke all on function public.admin_week_report(int) from public, anon, authenticated;

create or replace function public.send_admin_weekly() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.email_admins('Hometown Match weekly report: ' || to_char(now() - interval '7 days', 'FMMon FMDD') || ' to ' || to_char(now(), 'FMMon FMDD'),
                              public.admin_week_report(7), 'admin-weekly');
end $$;
revoke all on function public.send_admin_weekly() from public, anon, authenticated;

-- Mondays 13:23 UTC (8:23 am Eastern in winter, 9:23 am in summer)
do $$ begin
  perform cron.schedule('hm-admin-weekly', '23 13 * * 1', 'select public.send_admin_weekly()');
exception when others then
  raise notice 'Could not schedule the admin weekly report (turn on pg_cron, then run this again): %', sqlerrm;
end $$;
