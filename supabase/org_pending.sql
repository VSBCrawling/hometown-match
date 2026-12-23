-- Hometown Match: organizers see (and can remind / remove) the pending invitations for their own organizations.
-- Needs invite_reminders.sql, manual_gifts.sql, multi_org.sql. Safe to run again.
drop function if exists public.org_pending_list();
create or replace function public.org_pending_list()
returns table (kind text, name text, email text, org text, detail text, invited_by text, created_at timestamptz, id uuid, owner uuid, reminders int, last_sent timestamptz)
language sql stable security definer set search_path = public as $$
  select x.kind, x.name, x.email, x.org, x.detail, x.invited_by, x.created_at, x.id, x.owner, coalesce(m.n, 0), m.last_sent from (
    select 'co-organizer'::text as kind, c.name, c.email, org_display_name(c.chair) as org, null::text as detail, u.email::text as invited_by, c.created_at, c.id, c.chair as owner
      from co_organizers c left join auth.users u on u.id = org_chair(c.chair) where c.member is null and public.manages(c.chair)
    union all
    select 'business', e.business_name, e.email, l.org, l.title, u.email, e.created_at, e.id, l.owner
      from email_invites e join listings l on l.id = e.listing_id left join auth.users u on u.id = e.invited_by
     where e.claimed_by is null and public.manages(l.owner) and coalesce(l.status, 'open') <> 'done'
    union all
    select 'business on site', coalesce(bp.name, b.email::text), b.email::text, l.org, l.title, u.email, v.created_at, v.id, l.owner
      from invitations v join listings l on l.id = v.listing_id
      left join business_profiles bp on bp.owner = v.business left join auth.users b on b.id = v.business left join auth.users u on u.id = v.invited_by
     where public.manages(l.owner) and coalesce(l.status, 'open') <> 'done'
       and not exists (select 1 from pledges p where p.listing_id = v.listing_id and p.owner = v.business)
    union all
    select 'gift invite', p.org, m2.email, l.org, l.title, u.email, m2.invited_at, m2.pledge_id, l.owner
      from manual_gifts m2 join pledges p on p.id = m2.pledge_id join listings l on l.id = m2.listing_id left join auth.users u on u.id = m2.entered_by
     where m2.invited_at is not null and m2.claimed_by is null and m2.email is not null and public.manages(l.owner) and coalesce(l.status, 'open') <> 'done'
    union all
    select 'family', f.family_name, f.email, org_display_name(f.org_owner), null, u.email, f.created_at, f.id, f.org_owner
      from family_invites f left join auth.users u on u.id = org_chair(f.org_owner) where f.claimed_by is null and public.manages(f.org_owner)
  ) x left join invite_reminders m on m.kind = x.kind and m.invite_id = x.id
  order by 7 desc limit 300;
$$;
revoke all on function public.org_pending_list() from public, anon;
grant execute on function public.org_pending_list() to authenticated;

create or replace function public.org_remind_invite(p_kind text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.org_pending_list() x where x.kind = p_kind and x.id = p_id) then raise exception 'Not one of your invitations'; end if;
  return public.send_invite_reminder(p_kind, p_id);
end $$;
revoke all on function public.org_remind_invite(text, uuid) from public, anon;
grant execute on function public.org_remind_invite(text, uuid) to authenticated;

create or replace function public.org_remove_pending(p_kind text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from public.org_pending_list() x where x.kind = p_kind and x.id = p_id) then raise exception 'Not one of your invitations'; end if;
  if    p_kind = 'co-organizer'     then delete from co_organizers  where id = p_id and member is null;
  elsif p_kind = 'business'         then delete from email_invites  where id = p_id and claimed_by is null;
  elsif p_kind = 'business on site' then delete from invitations    where id = p_id;
  elsif p_kind = 'gift invite'      then update manual_gifts set invited_at = null where pledge_id = p_id and claimed_by is null;
  elsif p_kind = 'family'           then delete from family_invites where id = p_id and claimed_by is null;
  else raise exception 'Unknown kind %', p_kind; end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.org_remove_pending(text, uuid) from public, anon;
grant execute on function public.org_remove_pending(text, uuid) to authenticated;
