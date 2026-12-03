-- Hometown Match: a business can decline an invitation ("Not this time") and bring it back later. Safe to run again.
alter table public.invitations add column if not exists declined_at timestamptz;

create or replace function public.decline_invitation(p_id uuid, p_decline boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update invitations set declined_at = case when p_decline then now() else null end
   where id = p_id and business = auth.uid();
  if not found then raise exception 'That invitation isn''t yours'; end if;
end $$;
revoke all on function public.decline_invitation(uuid, boolean) from public, anon;
grant execute on function public.decline_invitation(uuid, boolean) to authenticated;
