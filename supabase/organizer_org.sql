-- Hometown Match: when an admin adds an organizer with an organization name, that organization is
-- created for them (they are its chair) the moment they sign up. Also fixes anyone who already signed up.
-- Run AFTER multi_org.sql (and again after re-running admin_invites.sql). Safe to run again.

create or replace function public.claim_organizer_invite() returns boolean
language plpgsql security definer set search_path = public as $$
declare my_email text; inv record;
begin
  if public.my_role() is distinct from 'organizer' then return false; end if;
  select email into my_email from auth.users where id = auth.uid();
  select * into inv from organizer_invites where lower(email) = lower(my_email) and claimed_by is null limit 1;
  if not found then return false; end if;
  update organizer_invites set claimed_by = auth.uid() where id = inv.id;
  insert into organizer_approvals (user_id, status, decided_by) values (auth.uid(), 'approved', inv.invited_by)
    on conflict (user_id) do nothing;
  if inv.name is not null then update profiles set name = coalesce(name, inv.name) where id = auth.uid(); end if;
  if nullif(trim(inv.org), '') is not null
     and not exists (select 1 from organizations where created_by = auth.uid() and lower(name) = lower(trim(inv.org))) then
    insert into organizations (created_by, name) values (auth.uid(), left(trim(inv.org), 80));
  end if;
  return true;
end $$;
revoke all on function public.claim_organizer_invite() from public, anon;
grant execute on function public.claim_organizer_invite() to authenticated;

-- Organizers who already signed up from an invite with an organization name: create it now.
insert into organizations (created_by, name)
select distinct i.claimed_by, left(trim(i.org), 80)
  from organizer_invites i
 where i.claimed_by is not null and nullif(trim(i.org), '') is not null
   and not exists (select 1 from organizations o where o.created_by = i.claimed_by and lower(o.name) = lower(trim(i.org)))
   and not exists (select 1 from org_profiles p where p.owner = i.claimed_by and lower(p.name) = lower(trim(i.org)))
   and not exists (select 1 from listings l where l.owner = i.claimed_by and lower(l.org) = lower(trim(i.org)));

-- Invite emails: the sign-up link fills in the person's email and organization (or family / business) name.
create or replace function public.url_enc(t text) returns text
language plpgsql immutable as $$
declare r text := ''; b bytea; c int;
begin
  if t is null then return null; end if;
  b := convert_to(t, 'UTF8');
  for i in 0 .. length(b) - 1 loop
    c := get_byte(b, i);
    if c between 48 and 57 or c between 65 and 90 or c between 97 and 122 or c in (45, 46, 95, 126, 64) then r := r || chr(c);
    else r := r || '%' || upper(lpad(to_hex(c), 2, '0')); end if;
  end loop;
  return r;
end $$;

do $$
declare x record; def text;
begin
  for x in select * from (values
    ('on_organizer_invite', '''#signup-organizer" style=', '''#signup-organizer&e='' || public.url_enc(new.email) || coalesce(''&n='' || public.url_enc(nullif(trim(new.org), '''')), '''') || ''" style='),
    ('on_co_organizer',     '''#signup-organizer" style=', '''#signup-organizer&e='' || public.url_enc(new.email) || coalesce(''&n='' || public.url_enc(org_name), '''') || ''" style='),
    ('on_email_invite',     '''#signup-business" style=',  '''#signup-business&e='' || public.url_enc(new.email) || coalesce(''&n='' || public.url_enc(new.business_name), '''') || ''" style='),
    ('on_family_invite',    '''#signup-family" style=',    '''#signup-family&e='' || public.url_enc(new.email) || coalesce(''&n='' || public.url_enc(new.family_name), '''') || ''" style=')
  ) v(fn, marker, repl) loop
    begin
      def := pg_get_functiondef(('public.' || x.fn || '()')::regprocedure);
      if position('url_enc' in def) = 0 and position(x.marker in def) > 0 then
        execute replace(def, x.marker, x.repl);
      end if;
    exception when undefined_function then null;
    end;
  end loop;
end $$;
