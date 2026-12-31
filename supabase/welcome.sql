-- Hometown Match: a "getting started" email for each role. Run AFTER organizer_approval.sql and lock_email_functions.sql.
-- Safe to run again.
--   Businesses and families: sent once their email is confirmed and they have a role.
--   Organizers: sent when they're approved (it replaces the old "You're approved" email). Invited organizers are
--   approved automatically, so they get it right away.
-- Each person gets their welcome only once.

create table if not exists public.welcome_sent (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role    text,
  sent_at timestamptz not null default now()
);
alter table public.welcome_sent enable row level security;  -- no policies: only the database uses it

-- The email itself. p_name may be null.
create or replace function public.welcome_html(p_role text, p_name text, p_site text) returns text
language plpgsql immutable set search_path = public as $$
declare h text; btn text := 'display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold;font-size:14px';
begin
  h := '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr>'
    || '<td style="padding-right:10px"><img src="' || p_site || 'icon-192.png" width="40" height="40" alt="" style="border-radius:10px;display:block"></td>'
    || '<td style="font:bold 18px Arial,sans-serif;color:#101828">Hometown Match<br><span style="font-weight:normal;font-size:13px;color:#5d6b82">Fundraising Powered by Your Community</span></td></tr></table>'
    || '<p style="font-size:16px">Hi' || coalesce(' ' || html_escape(nullif(trim(p_name), '')), '') || ',</p>';
  if p_role = 'organizer' then
    h := h || '<p style="font-size:16px">You''re approved! Welcome to Hometown Match. Here''s how to get your first fundraiser going:</p>'
      || public.welcome_step(1, 'Set up your organization', 'Add your mailing address (it''s the return address on thank-you cards), your logo, and your organization page with a link to share.', 'Open your dashboard', p_site || '#dash', btn)
      || public.welcome_step(2, 'Post your first fundraiser', 'Start from a template like basket bingo, a golf outing, a 5K or a spaghetti dinner. Add your wish list, sponsor levels and volunteer jobs.', 'Post a fundraiser', p_site || '#dash', btn)
      || public.welcome_step(3, 'Invite your people', 'Add co-organizers to help run things. Share your link or QR code with families so they can join and volunteer. Use Find to invite local businesses that give what you need.', 'Find businesses', p_site || '#find', btn)
      || public.welcome_step(4, 'After the event, say thank you', 'Mark gifts received, send personal thank-you emails in a few taps, and have us mail real thank-you cards. Print the one-page day-of sheet for event day.', 'About thank-you cards', p_site || 'thank-you-cards/', btn);
  elsif p_role = 'business' then
    h := h || '<p style="font-size:16px">Thanks for joining Hometown Match! Local schools, teams and charities post what they need, and you choose how to help. Here''s how to get started:</p>'
      || public.welcome_step(1, 'Turn on alerts', 'Pick your town, what you like to give (gift baskets, food, a venue, sponsorships) and your usual gift. When a matching fundraiser is posted, you get an email and can offer help in one tap.', 'Set up alerts', p_site || '#alerts', btn)
      || public.welcome_step(2, 'Create your business page', 'Add your logo, a short "About us / Why we give", your website and hours. It shows on the thank-you wall so the community knows who''s giving back.', 'Edit your profile', p_site || '#invites', btn)
      || public.welcome_step(3, 'Give and get thanked', 'Offer a gift, the organizer confirms it, and your business is featured on the thank-you wall. As your gifts add up you earn trophies, from Helping Hand to Community Hero.', 'See fundraisers', p_site || '#fundraisers', btn)
      || public.welcome_step(4, 'Get your page seen', 'When you edit your profile, switch on "Show my page on the web". You get a link (hometownmatch.org/b/your-name) to share on Facebook and your website, and your page can show up in local searches. Every cause you help is listed on it.', 'Turn on your page', p_site || '#invites', btn);
  elsif p_role = 'family' then
    h := h || '<p style="font-size:16px">Welcome to Hometown Match! It''s where your school, team or club organizes its fundraisers. Here''s how to pitch in:</p>'
      || public.welcome_step(1, 'Join your organization', 'Find your school, team or club and ask to join. An organizer approves you, usually within a day or two.', 'Find your organization', p_site || '#find', btn)
      || public.welcome_step(2, 'Sign up to volunteer', 'Pick volunteer jobs at upcoming events, like selling tickets, setting up or cleaning up. You''ll see everything you signed up for in one place.', 'Your volunteering', p_site || '#volunteering', btn)
      || public.welcome_step(3, 'Spread the word', 'Know a local business that likes to help? Share a fundraiser with them. Every gift basket and sponsor helps.', 'See fundraisers', p_site || '#fundraisers', btn);
  else
    return null;
  end if;
  return h || '<p style="font-size:15px;color:#5d6b82;margin-top:20px">Questions? Just reply to this email. We''re happy to help.</p>';
end $$;

create or replace function public.welcome_step(n int, title text, body text, label text, url text, btn text) returns text
language sql immutable as $$
  select '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 16px;border:1px solid #e4e8ef;border-radius:12px"><tr>'
      || '<td valign="top" style="padding:14px 0 14px 14px;width:34px"><div style="width:28px;height:28px;border-radius:14px;background:#0a5cff;color:#fff;font:bold 15px/28px Arial,sans-serif;text-align:center">' || n || '</div></td>'
      || '<td style="padding:14px"><div style="font:bold 16px Arial,sans-serif;color:#101828;margin-bottom:4px">' || title || '</div>'
      || '<div style="font-size:15px;line-height:1.5;color:#344054;margin-bottom:10px">' || body || '</div>'
      || '<a href="' || url || '" style="' || btn || '">' || label || '</a></td></tr></table>'
$$;

create or replace function public.welcome_subject(p_role text) returns text language sql immutable as $$
  select case p_role
    when 'organizer' then 'You''re approved! Getting started on Hometown Match'
    when 'business'  then 'Welcome to Hometown Match: how to start helping'
    when 'family'    then 'Welcome to Hometown Match: how to pitch in'
  end
$$;

-- Send the welcome if this person is ready for it and hasn't had it yet.
create or replace function public.send_welcome(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u record; pr record; site text;
begin
  if exists (select 1 from welcome_sent where user_id = p_user) then return; end if;
  select id, email, email_confirmed_at into u from auth.users where id = p_user;
  if u.id is null or u.email_confirmed_at is null then return; end if;
  select role, name into pr from profiles where id = p_user;
  if pr.role is null or pr.role not in ('organizer', 'business', 'family') then return; end if;
  if pr.role = 'organizer' and not exists (select 1 from organizer_approvals where user_id = p_user and status = 'approved') then return; end if;
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  if right(site, 1) <> '/' then site := site || '/'; end if;
  insert into welcome_sent (user_id, role) values (p_user, pr.role) on conflict do nothing;
  if not found then return; end if;
  perform public.send_simple_email(u.email, pr.name, public.welcome_subject(pr.role), public.welcome_html(pr.role, pr.name, site),
                                   null, p_user, 'welcome-' || pr.role);
exception when others then
  raise warning 'Hometown Match welcome email failed: %', sqlerrm;
end $$;
revoke execute on function public.send_welcome(uuid) from public, anon, authenticated;

-- Triggers: email confirmed, role chosen, organizer approved.
create or replace function public.welcome_on_confirm() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then perform public.send_welcome(new.id); end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists hm_welcome_on_confirm on auth.users;
create trigger hm_welcome_on_confirm after update of email_confirmed_at on auth.users
  for each row execute function public.welcome_on_confirm();

create or replace function public.welcome_on_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.role is distinct from old.role then perform public.send_welcome(new.id); end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists hm_welcome_on_role on public.profiles;
create trigger hm_welcome_on_role after insert or update of role on public.profiles
  for each row execute function public.welcome_on_role();

-- Organizer approved: the welcome replaces the short "You're approved" email. Declined stays as it was.
create or replace function public.on_organizer_decision() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text; nm text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  if new.status = 'approved' then
    if exists (select 1 from welcome_sent where user_id = new.user_id) then return new; end if;  -- already welcomed
    perform public.send_welcome(new.user_id);
  else
    select u.email, p.name into em, nm from auth.users u left join profiles p on p.id = u.id where u.id = new.user_id;
    perform public.send_simple_email(em, nm, 'About your Hometown Match organizer account',
      '<p>Hi' || coalesce(' ' || html_escape(nm), '') || ',</p><p>We weren''t able to approve your organizer account. If you think this is a mistake, reply to this email or write to hello@hometownmatch.org.</p>',
      null, new.user_id, 'organizer-declined');
  end if;
  return new;
exception when others then return new;
end $$;

revoke execute on function public.welcome_on_confirm(), public.welcome_on_role(), public.on_organizer_decision() from public, anon, authenticated;

-- Everyone who already has an account counts as welcomed, so nobody gets a surprise email today.
-- (Organizers still waiting for approval, and people who haven't confirmed their email yet, will get it when they're ready.)
insert into public.welcome_sent (user_id, role)
  select p.id, p.role from public.profiles p join auth.users u on u.id = p.id
   where u.email_confirmed_at is not null
     and not (p.role = 'organizer' and not exists (select 1 from public.organizer_approvals a where a.user_id = p.id and a.status = 'approved'))
  on conflict do nothing;

-- Admins only: email yourself a preview of all three welcomes.
create or replace function public.preview_welcome_emails() returns int
language plpgsql security definer set search_path = public as $$
declare site text; r text; n int := 0;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  if right(site, 1) <> '/' then site := site || '/'; end if;
  foreach r in array array['organizer', 'business', 'family'] loop
    perform public.email_admins('[Preview] ' || public.welcome_subject(r), public.welcome_html(r, 'Alex', site), 'welcome-preview');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.preview_welcome_emails() from public, anon, authenticated;
