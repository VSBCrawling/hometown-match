-- Hometown Match: an organization can approve volunteer sign-ups automatically. Run AFTER volunteer_approval.sql.
-- Safe to run again. Off by default (organizers approve each one). Turning it on also approves everyone waiting.
create table if not exists public.volunteer_settings (
  owner        uuid primary key,          -- the organization (a fundraiser's owner)
  auto_approve boolean not null default false,
  updated_by   uuid default auth.uid(),
  updated_at   timestamptz not null default now()
);
alter table public.volunteer_settings enable row level security;
drop policy if exists "organizers see volunteer settings" on public.volunteer_settings;
create policy "organizers see volunteer settings" on public.volunteer_settings for select to authenticated
  using (public.manages(owner) or public.is_admin());

create or replace function public.signup_defaults() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := case when public.is_listing_owner(new.listing_id)
                       or exists (select 1 from listings l join volunteer_settings v on v.owner = l.owner
                                   where l.id = new.listing_id and v.auto_approve)
                     then 'approved' else 'pending' end;
  new.decided_at := null; new.decided_by := null;
  return new;
end $$;
revoke execute on function public.signup_defaults() from public, anon, authenticated;

-- Organizer: switch auto-approve on or off. Returns how many waiting sign-ups were approved.
create or replace function public.set_volunteer_auto(p_owner uuid, p_on boolean) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if not public.manages(p_owner) then raise exception 'Only this organization''s organizers can change that'; end if;
  insert into volunteer_settings (owner, auto_approve) values (p_owner, p_on)
    on conflict (owner) do update set auto_approve = p_on, updated_by = auth.uid(), updated_at = now();
  if p_on then
    update signups s set status = 'approved', decided_at = now(), decided_by = auth.uid()
      from listings l where l.id = s.listing_id and l.owner = p_owner and s.status = 'pending';
    get diagnostics n = row_count;
  end if;
  return n;
end $$;
revoke all on function public.set_volunteer_auto(uuid, boolean) from public, anon;
grant execute on function public.set_volunteer_auto(uuid, boolean) to authenticated;
