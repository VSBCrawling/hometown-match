-- Hometown Match: emails for family join requests.
-- The organizer is emailed when a family asks to join; the family is emailed when approved or declined.
-- Run after decisions.sql: Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create or replace function public.send_simple_email(p_to text, p_name text, p_subject text, p_html text, p_listing uuid, p_who uuid, p_channel text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare api_key text; sender text; req bigint;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  if api_key is null or sender is null or p_to is null then return; end if;
  select net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object('sender', jsonb_build_object('name', 'Hometown Match', 'email', sender),
              'to', jsonb_build_array(jsonb_build_object('email', p_to, 'name', coalesce(p_name, p_to))),
              'subject', left(p_subject, 150),
              'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">' || p_html || '<p style="color:#8a94a6;font-size:12px;margin-top:24px"><b style="color:#0a5cff;font-size:13px">People helping people through fundraising.</b><br>Sent by <a href="https://hometownmatch.org/" style="color:#8a94a6">Hometown Match</a>, where local schools, clubs and teams connect with the businesses and families who support them. You are getting this email because of your account or an invitation on Hometown Match. Questions? Write to hello@hometownmatch.org.</p></div>',
              'textContent', regexp_replace(p_html, '<[^>]+>', ' ', 'g'))
  ) into req;
  insert into alert_log (listing_id, business, email, request_id, channel) values (p_listing, p_who, p_to, req, p_channel);
exception when others then
  raise warning 'Hometown Match email failed: %', sqlerrm;
end $$;

create or replace function public.on_membership_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; org_email text; org_name text; fam_email text;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select u.email into org_email from auth.users u where u.id = new.org_owner;
  select coalesce((select org from listings where owner = new.org_owner order by created_at desc limit 1), pr.name, 'your organization')
    into org_name from profiles pr where pr.id = new.org_owner;
  org_name := coalesce(org_name, 'your organization');
  select u.email into fam_email from auth.users u where u.id = new.member;

  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.send_simple_email(org_email, org_name,
      new.family || ' asked to volunteer with ' || org_name,
      '<p><b>' || html_escape(new.family) || '</b> asked to join ' || html_escape(org_name) || ' as a volunteer family'
        || coalesce(' (phone ' || html_escape(new.phone) || ')', '') || '.</p>'
        || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Approve or decline</a></p>',
      null, new.org_owner, 'family-request');
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('approved','declined') then
    if new.status = 'approved' then
      perform public.send_simple_email(fam_email, new.family,
        'You''re in! ' || org_name || ' approved your family',
        '<p>Hi ' || html_escape(new.family) || ',</p><p>' || html_escape(org_name) || ' approved you as a volunteer family. You can now sign up for volunteer jobs at their events.</p>'
          || '<p><a href="' || site || '#volunteering" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Choose a volunteer job</a></p>',
        null, new.member, 'family-approved');
    else
      perform public.send_simple_email(fam_email, new.family,
        'An update on your request to join ' || org_name,
        '<p>Hi ' || html_escape(new.family) || ',</p><p>' || html_escape(org_name) || ' wasn''t able to approve your request to volunteer. If you think this is a mistake, please contact them directly.</p>',
        null, new.member, 'family-declined');
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists membership_emails on public.memberships;
create trigger membership_emails after insert or update on public.memberships
  for each row execute function public.on_membership_change();
