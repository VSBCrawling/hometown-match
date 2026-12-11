-- Hometown Match: businesses invited from "gift given offline" show up in Pending invitations (with Remind / Remove).
-- Safe to run again. Needs manual_gifts.sql, invite_reminders.sql and pending_cleanup.sql already installed.
do $$
declare d text; a text;
begin
  -- 1) the list the reminder job reads
  d := pg_get_functiondef('public.pending_invite_rows()'::regprocedure);
  if d not like '%gift invite%' then
    a := E'  union all\n  select ''family'', f.id';
    if position(a in d)=0 then raise exception 'anchor 1'; end if;
    d := replace(d, a, E'  union all\n  select ''gift invite'', m.pledge_id, p.org, m.email, coalesce(public.org_display_name(l.owner), l.org), l.title, l.id, m.invited_at\n    from manual_gifts m join pledges p on p.id = m.pledge_id join listings l on l.id = m.listing_id\n   where m.invited_at is not null and m.claimed_by is null and m.email is not null and coalesce(l.status, ''open'') <> ''done''\n' || a);
    execute d;
  end if;
  -- 2) the admin Invites tab
  d := pg_get_functiondef('public.admin_pending_list()'::regprocedure);
  if d not like '%gift invite%' then
    a := E'    union all\n    select ''family'', f.family_name';
    if position(a in d)=0 then raise exception 'anchor 2'; end if;
    d := replace(d, a, E'    union all\n    select ''gift invite'', p.org, m.email, coalesce(org_display_name(l.owner), l.org), l.title, u.email, m.invited_at, m.pledge_id\n      from manual_gifts m join pledges p on p.id = m.pledge_id join listings l on l.id = m.listing_id left join auth.users u on u.id = m.entered_by\n      where m.invited_at is not null and m.claimed_by is null and m.email is not null and coalesce(l.status, ''open'') <> ''done''\n' || a);
    execute d;
  end if;
  -- 3) Remove: cancels the invitation only; the gift stays on the thank-you wall
  d := pg_get_functiondef('public.admin_remove_pending(text,uuid)'::regprocedure);
  if d not like '%gift invite%' then
    a := E'  elsif p_kind = ''family''';
    if position(a in d)=0 then raise exception 'anchor 3'; end if;
    d := replace(d, a, E'  elsif p_kind = ''gift invite''    then update manual_gifts set invited_at = null where pledge_id = p_id and claimed_by is null;\n' || a);
    execute d;
  end if;
  -- 4) Remind wording
  d := pg_get_functiondef('public.send_invite_reminder(text,uuid)'::regprocedure);
  if d not like '%gift invite%' then
    a := E'  else\n    subj := ''Reminder: '' || r.org || '' invited your family';
    if position(a in d)=0 then raise exception 'anchor 4'; end if;
    d := replace(d, a, E'  elsif p_kind = ''gift invite'' then\n    subj := ''Reminder: claim your spot on Hometown Match'';\n    msg := ''Thank you for supporting <b>'' || html_escape(coalesce(r.title, ''our fundraiser'')) || ''</b>! <b>'' || html_escape(r.org) || ''</b> added your business as a supporter on Hometown Match. Create a free business account with this email address and your gift moves to your account, with your logo on the thank-you wall.'';\n    link := site || ''#signup-business''; btn := ''Claim your business'';\n' || a);
    execute d;
  end if;
end $$;
