-- Hometown Match: site admins approve new organizers and handle reports.
-- Run AFTER co_organizers.sql (this is now the LAST file), then make yourself an admin with the
-- one line in README.md ("Organizer approval"). Safe to run again.
-- The first time it runs, every organizer who already exists is approved automatically.

create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;
drop policy if exists "admins see admins" on public.site_admins;
create policy "admins see admins" on public.site_admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from site_admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

do $$ begin
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'organizer_approvals') then
    create table public.organizer_approvals (
      user_id      uuid primary key references auth.users(id) on delete cascade,
      status       text not null check (status in ('approved','declined')),
      decided_at   timestamptz not null default now(),
      decided_by   uuid references auth.users(id) on delete set null
    );
    insert into public.organizer_approvals (user_id, status)
      select id, 'approved' from public.profiles where role = 'organizer';
  end if;
end $$;
alter table public.organizer_approvals enable row level security;
drop policy if exists "see own approval" on public.organizer_approvals;
drop policy if exists "admins decide"    on public.organizer_approvals;
drop policy if exists "admins change"    on public.organizer_approvals;
drop policy if exists "admins undo"      on public.organizer_approvals;
create policy "see own approval" on public.organizer_approvals for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admins decide"    on public.organizer_approvals for insert to authenticated with check (public.is_admin());
create policy "admins change"    on public.organizer_approvals for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins undo"      on public.organizer_approvals for delete to authenticated using (public.is_admin());

create or replace function public.is_approved_organizer(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organizer_approvals where user_id = p and status = 'approved');
$$;
grant execute on function public.is_approved_organizer(uuid) to authenticated;

-- Only approved organizations can post (co-organizers post for their approved chair).
drop policy if exists "post listings" on public.listings;
create policy "post listings" on public.listings for insert to authenticated
  with check (public.manages(owner) and public.my_role() = 'organizer' and public.is_approved_organizer(owner)
              and kind in ('event','season','need'));

-- Admins can remove any post and see and clear reports.
drop policy if exists "admins remove posts" on public.listings;
create policy "admins remove posts" on public.listings for delete to authenticated using (public.is_admin());
drop policy if exists "admins see reports" on public.reports;
create policy "admins see reports" on public.reports for select to authenticated using (public.is_admin());
drop policy if exists "admins clear reports" on public.reports;
create policy "admins clear reports" on public.reports for delete to authenticated using (public.is_admin());
drop policy if exists "report" on public.reports;
create policy "report" on public.reports for insert to authenticated
  with check (reporter = auth.uid()
              and (select count(*) from public.reports r where r.reporter = auth.uid() and r.created_at > now() - interval '1 day') < 20);

-- Organizers waiting for a decision, with their email, for admins only.
create or replace function public.admin_organizers()
returns table (id uuid, name text, email text, signed_up timestamptz, status text)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.name, (select org from listings where owner = p.id order by created_at desc limit 1)), u.email, u.created_at,
         coalesce(a.status, 'pending')
    from profiles p join auth.users u on u.id = p.id left join organizer_approvals a on a.user_id = p.id
   where p.role = 'organizer' and public.is_admin()
     and not exists (select 1 from co_organizers c where c.member = p.id and a.user_id is null)
   order by (a.status is null) desc, u.created_at desc
   limit 300;
$$;
revoke all on function public.admin_organizers() from public, anon;
grant execute on function public.admin_organizers() to authenticated;

-- Emails: admins hear about new organizers and reports; organizers hear when they're decided.
create or replace function public.email_admins(p_subject text, p_html text, p_channel text) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select u.email from site_admins s join auth.users u on u.id = s.user_id loop
    perform public.send_simple_email(r.email, 'Hometown Match admin', p_subject, p_html, null, null, p_channel);
  end loop;
end $$;

create or replace function public.on_new_organizer() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; em text;
begin
  if new.role <> 'organizer' or exists (select 1 from organizer_approvals where user_id = new.id) then return new; end if;
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select email into em from auth.users where id = new.id;
  perform public.email_admins('New organizer waiting for approval: ' || coalesce(new.name, em),
    '<p><b>' || html_escape(coalesce(new.name, 'A new organizer')) || '</b> (' || html_escape(em) || ') signed up as an organizer on Hometown Match.</p>'
      || '<p><a href="' || site || '#admin" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Approve or decline</a></p>',
    'admin-new-organizer');
  return new;
exception when others then return new;
end $$;
drop trigger if exists new_organizer_email on public.profiles;
create trigger new_organizer_email after insert or update of role on public.profiles
  for each row execute function public.on_new_organizer();

create or replace function public.on_organizer_decision() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; em text; nm text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select u.email, p.name into em, nm from auth.users u left join profiles p on p.id = u.id where u.id = new.user_id;
  if new.status = 'approved' then
    perform public.send_simple_email(em, nm, 'You''re approved to post on Hometown Match',
      '<p>Hi' || coalesce(' ' || html_escape(nm), '') || ',</p><p>Your organizer account is approved. You can now post fundraisers, sponsor levels and needs, and invite businesses and families.</p>'
        || '<p><a href="' || site || '#dash" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Post your first fundraiser</a></p>',
      null, new.user_id, 'organizer-approved');
  else
    perform public.send_simple_email(em, nm, 'About your Hometown Match organizer account',
      '<p>Hi' || coalesce(' ' || html_escape(nm), '') || ',</p><p>We weren''t able to approve your organizer account. If you think this is a mistake, reply to this email or write to hello@hometownmatch.org.</p>',
      null, new.user_id, 'organizer-declined');
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists organizer_decision_email on public.organizer_approvals;
create trigger organizer_decision_email after insert or update on public.organizer_approvals
  for each row execute function public.on_organizer_decision();

create or replace function public.on_report() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text; l record;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url' limit 1;
  site := coalesce(site, 'https://hometownmatch.org/');
  select * into l from listings where id = new.listing_id;
  perform public.email_admins('Post reported: ' || coalesce(l.title, 'a post'),
    '<p>Someone reported <b>' || html_escape(coalesce(l.title, 'a post')) || '</b>' || coalesce(' by ' || html_escape(l.org), '') || '.</p>'
      || '<p>Reason: ' || html_escape(new.reason) || '</p>'
      || '<p><a href="' || site || '#admin" style="display:inline-block;background:#0a5cff;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Review it</a></p>',
    'admin-report');
  return new;
exception when others then return new;
end $$;
drop trigger if exists report_email on public.reports;
create trigger report_email after insert on public.reports
  for each row execute function public.on_report();
