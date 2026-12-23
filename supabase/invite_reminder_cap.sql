-- Automatic invite reminders: stop after 5 (was 3). Anyone who reaches 5 shows in the
-- admin "Reminders used up" bucket in Pending invitations, where an admin can send one by hand.
do $$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname='send_invite_reminders';
  if d like '%coalesce(m.n, 0) < 3%' then
    execute replace(d, 'coalesce(m.n, 0) < 3', 'coalesce(m.n, 0) < 5');
  end if;
end $$;
