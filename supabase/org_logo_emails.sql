-- Hometown Match: the organization's logo at the top of emails that go from a club to a business
-- (new-fundraiser alerts, invitations, pledge updates, thank-yous, invitations by email).
-- No logo uploaded? The organization's name shows in bold instead.
-- Run AFTER alerts.sql, permissions.sql, decisions.sql, thank_yous.sql and email_invites.sql. Safe to run again.
create or replace function public.org_logo_html(p_owner uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when coalesce(op.logo_url, '') ~* '^https://' then
      '<p style="margin:0 0 14px"><img src="' || html_escape(op.logo_url) || '" alt="' || html_escape(coalesce(public.org_display_name(p_owner), 'Organization logo'))
        || '" height="64" style="height:64px;width:auto;max-width:220px;display:block;border:0"></p>'
    when coalesce(public.org_display_name(p_owner), '') <> '' then
      '<p style="margin:0 0 14px;font-size:18px;font-weight:bold;color:#101828">' || html_escape(public.org_display_name(p_owner)) || '</p>'
    else '' end
  from (select 1) x left join org_profiles op on op.owner = p_owner
$$;
revoke all on function public.org_logo_html(uuid) from public, anon, authenticated;

do $$
declare r record; d text; n text;
begin
  for r in select * from (values
    ('send_business_alerts',  '|| ''<p style="color:#5d6b82;margin:0 0 8px">'' || html_escape(what)',
                              '|| public.org_logo_html(new.owner) || ''<p style="color:#5d6b82;margin:0 0 8px">'' || html_escape(what)'),
    ('send_invitation_email', '|| ''<p style="color:#5d6b82;margin:0 0 8px">You have been invited to help</p>''',
                              '|| public.org_logo_html(l.owner) || ''<p style="color:#5d6b82;margin:0 0 8px">You have been invited to help</p>'''),
    ('email_pledge_update',   'color:#101828"><p>Hi '' || html_escape(b.org)',
                              'color:#101828">'' || public.org_logo_html(l.owner) || ''<p>Hi '' || html_escape(b.org)'),
    ('send_thank_yous',       'html := ''<div style="white-space:normal">''',
                              'html := public.org_logo_html(l.owner) || ''<div style="white-space:normal">'''),
    ('on_email_invite',       '''<p>Hi '' || html_escape(new.business_name) || '',</p>''',
                              'public.org_logo_html(l.owner) || ''<p>Hi '' || html_escape(new.business_name) || '',</p>''')
  ) as t(fn, old, new) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.fn limit 1;
    if d is null then raise notice 'skipped % (function not found)', r.fn; continue; end if;
    if position('org_logo_html' in d) > 0 then raise notice '% already has the logo', r.fn; continue; end if;
    n := replace(d, r.old, r.new);
    if n = d then raise notice 'skipped % (text to change not found)', r.fn; continue; end if;
    execute n;
  end loop;
end $$;

-- Also on the "thank you, claim your spot" email sent for gifts given offline.
do $$ declare d text; a text := $a$'<p>Hi ' || html_escape(p.org) || ',</p>'$a$;
begin
  select pg_get_functiondef('public.invite_manual_gift(uuid)'::regprocedure) into d;
  if d like '%org_logo_html%' then return; end if;
  if position(a in d)=0 then raise exception 'anchor not found'; end if;
  execute replace(d, a, $b$public.org_logo_html(l.owner) || $b$ || a);
end $$;
