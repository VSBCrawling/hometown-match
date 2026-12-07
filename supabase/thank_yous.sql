-- Hometown Match: organizers send a personal thank-you email to the businesses that supported a fundraiser.
-- Run AFTER multi_org.sql. Supabase > SQL Editor > New query > paste > Run. Safe to run again.

create table if not exists public.thank_yous (
  pledge_id   uuid primary key references public.pledges(id) on delete cascade,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  sent_by     uuid references auth.users(id) on delete set null,
  sent_at     timestamptz not null default now()
);
create index if not exists thank_yous_by_listing on public.thank_yous (listing_id);

alter table public.thank_yous enable row level security;
drop policy if exists "see thank-yous" on public.thank_yous;
-- The organization's team and the business that was thanked can see it. Rows are only written by send_thank_yous().
create policy "see thank-yous" on public.thank_yous for select to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and public.manages(l.owner))
         or exists (select 1 from pledges p where p.id = pledge_id and p.owner = auth.uid()));

-- Sends the organizer's note to each business. {business} in the note becomes the business's name.
-- p_pledges null = every received gift not thanked yet; otherwise exactly those pledges (to send again or thank early).
create or replace function public.send_thank_yous(p_listing uuid, p_message text, p_pledges uuid[] default null)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare api_key text; sender text; site text; l record; p record; b record;
        org_name text; reply text; gift text; html text; n int := 0; req bigint;
begin
  select * into l from listings where id = p_listing;
  if l.id is null or not public.manages(l.owner) then raise exception 'Only this fundraiser''s organizers can send thank-yous'; end if;
  if p_message is null or char_length(trim(p_message)) < 10 or char_length(p_message) > 3000 then
    raise exception 'Write a thank-you note (10 to 3000 characters)';
  end if;
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select decrypted_secret into sender  from vault.decrypted_secrets where name = 'alert_sender_email' limit 1;
  select decrypted_secret into site    from vault.decrypted_secrets where name = 'site_url' limit 1;
  if api_key is null or sender is null then raise exception 'Email isn''t set up yet (see Email alerts in the README)'; end if;
  site := coalesce(site, 'https://hometownmatch.org/');
  org_name := coalesce(public.org_display_name(l.owner), l.org);
  select coalesce(nullif(op.contact_email, ''), u.email) into reply
    from auth.users u left join org_profiles op on op.owner = l.owner where u.id = public.org_chair(l.owner);

  for p in
    select * from pledges pl
     where pl.listing_id = p_listing
       and not exists (select 1 from pledge_decisions d where d.pledge_id = pl.id and d.status = 'declined')
       and (case when p_pledges is null
                 then exists (select 1 from confirmations c where c.pledge_id = pl.id)
                      and not exists (select 1 from thank_yous t where t.pledge_id = pl.id)
                 else pl.id = any(p_pledges) end)
     order by pl.created_at
     limit 300
  loop
    select coalesce(bp.email, u.email) as email, coalesce(bpf.name, bp.org, p.org) as org
      into b from auth.users u left join business_prefs bp on bp.owner = u.id left join business_profiles bpf on bpf.owner = u.id
     where u.id = p.owner;
    continue when b.email is null;
    gift := concat_ws(' · ',
      case when p.tier_name is not null then html_escape(p.tier_name) || ' sponsor' end,
      case when p.item is not null then html_escape(p.item) || case when p.qty > 1 then ' × ' || p.qty else '' end end,
      case when p.amount > 0 then '$' || to_char(p.amount, 'FM999,999,990') end);
    html := '<div style="white-space:normal">'
      || replace(replace(html_escape(p_message), '{business}', html_escape(b.org)), E'\n', '<br>') || '</div>'
      || '<div style="margin-top:20px;padding:14px 16px;background:#f4f7fb;border-radius:10px;font-size:14px;color:#33415c">'
      || '<b>' || html_escape(l.title) || '</b> · ' || html_escape(org_name)
      || coalesce('<br>Your gift: ' || nullif(gift, ''), '')
      || '</div>'
      || '<p><a href="' || site || '#l-' || l.id || '" style="color:#0a5cff;font-weight:bold">See the fundraiser and thank-you wall</a></p>';
    select net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', api_key, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', left(org_name || ' via Hometown Match', 70), 'email', sender),
        'to', jsonb_build_array(jsonb_build_object('email', b.email, 'name', b.org)),
        'subject', left('Thank you from ' || org_name, 150),
        'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828;line-height:1.5">' || html
          || '<p style="color:#8a94a6;font-size:12px;margin-top:24px"><b style="color:#0a5cff;font-size:13px">People helping people through fundraising.</b><br>Sent by ' || html_escape(org_name) || ' through Hometown Match. Reply to this email to reach them.</p></div>',
        'textContent', replace(p_message, '{business}', b.org) || E'\n\n' || l.title || ' · ' || org_name || E'\n' || site || '#l-' || l.id)
        || case when reply is not null then jsonb_build_object('replyTo', jsonb_build_object('email', reply, 'name', org_name)) else '{}'::jsonb end
    ) into req;
    insert into alert_log (listing_id, business, email, request_id, channel) values (l.id, p.owner, b.email, req, 'thank-you');
    insert into thank_yous (pledge_id, listing_id, sent_by) values (p.id, l.id, auth.uid())
      on conflict (pledge_id) do update set sent_at = now(), sent_by = auth.uid();
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.send_thank_yous(uuid, text, uuid[]) from public, anon;
grant execute on function public.send_thank_yous(uuid, text, uuid[]) to authenticated;
