-- Hometown Match: admins can remove pending invitations. Run AFTER thank_yous.sql (or after multi_org.sql).
-- Supabase > SQL Editor > New query > paste > Run. Safe to run again.

-- The admins' pending list, with an id for each row so it can be removed.
create or replace function public.admin_pending_list()
returns table (kind text, name text, email text, org text, detail text, invited_by text, created_at timestamptz, id uuid)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'organizer'::text, i.name, i.email, i.org, null::text, u.email, i.created_at, i.id
      from organizer_invites i left join auth.users u on u.id = i.invited_by where i.claimed_by is null
    union all
    select 'co-organizer', c.name, c.email, org_display_name(c.chair), null, u.email, c.created_at, c.id
      from co_organizers c left join auth.users u on u.id = org_chair(c.chair) where c.member is null
    union all
    select 'business', e.business_name, e.email, l.org, l.title, u.email, e.created_at, e.id
      from email_invites e join listings l on l.id = e.listing_id left join auth.users u on u.id = e.invited_by where e.claimed_by is null
    union all
    select 'business on site', coalesce(bp.name, (select bq.org from business_prefs bq where bq.owner = v.business), b.email), b.email, l.org, l.title, u.email, v.created_at, v.id
      from invitations v join listings l on l.id = v.listing_id
      left join business_profiles bp on bp.owner = v.business
      left join auth.users b on b.id = v.business
      left join auth.users u on u.id = v.invited_by
      where not exists (select 1 from pledges p where p.listing_id = v.listing_id and p.owner = v.business)
        and coalesce(l.status, 'open') <> 'done'
    union all
    select 'family', f.family_name, f.email, org_display_name(f.org_owner), null, u.email, f.created_at, f.id
      from family_invites f left join auth.users u on u.id = org_chair(f.org_owner) where f.claimed_by is null
    union all
    select 'family request', m.family, u.email, org_display_name(m.org_owner), m.phone, null, m.created_at, m.id
      from memberships m left join auth.users u on u.id = m.member where m.status = 'pending'
  ) x
  where public.is_admin()
  order by 7 desc
  limit 500;
$$;
revoke all on function public.admin_pending_list() from public, anon;
grant execute on function public.admin_pending_list() to authenticated;

-- Remove one pending invitation (or a family's waiting request). Admins only.
create or replace function public.admin_remove_pending(p_kind text, p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if    p_kind = 'organizer'        then delete from organizer_invites where id = p_id and claimed_by is null;
  elsif p_kind = 'co-organizer'     then delete from co_organizers     where id = p_id and member is null;
  elsif p_kind = 'business'         then delete from email_invites     where id = p_id and claimed_by is null;
  elsif p_kind = 'business on site' then delete from invitations       where id = p_id;
  elsif p_kind = 'family'           then delete from family_invites    where id = p_id and claimed_by is null;
  elsif p_kind = 'family request'   then delete from memberships       where id = p_id and status = 'pending';
  else raise exception 'Unknown kind %', p_kind; end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.admin_remove_pending(text, uuid) from public, anon;
grant execute on function public.admin_remove_pending(text, uuid) to authenticated;
