-- Adds an "Add to Google Calendar" link to the family signed-up reminder emails.
do $$ declare d text; a text := $a$|| '<p style="margin-bottom:4px"><b>You signed up for:</b></p><ul style="margin-top:0">' || jobs || '</ul>'$a$;
begin
  select pg_get_functiondef('public.event_reminder_html(uuid,uuid,text)'::regprocedure) into d;
  if d like '%calendar.google.com%' then return; end if;
  if position(a in d)=0 then raise exception 'anchor not found'; end if;
  d := replace(d, a, a || $b$ || case when l.event_date is not null then '<p><a href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=' || replace(replace(l.title,'&','%26'),' ','%20') || '&dates=' || to_char(l.event_date,'YYYYMMDD') || '/' || to_char(l.event_date+1,'YYYYMMDD') || '&location=' || replace(replace(coalesce(l.venue,''),'&','%26'),' ','%20') || '">Add to Google Calendar</a></p>' else '' end$b$);
  execute d;
end $$;
