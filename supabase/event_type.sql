-- Hometown Match: remember the kind of event (bingo, pancake breakfast, ...) on each fundraiser. Safe to run again.
alter table public.listings add column if not exists etype text;
update public.listings set etype = case
  when title ilike '%bingo%' then 'bingo' when title ilike '%trivia%' then 'trivia' when title ilike '%poker%' then 'poker'
  when title ilike '%golf%' then 'golf' when title ilike '%5k%' or title ilike '%fun run%' then 'run'
  when title ilike '%soccer tournament%' then 'soccer' when title ilike '%spaghetti%' or title ilike '%dinner%' then 'dinner'
  when title ilike '%raffle%' then 'raffle' when title ilike '%pancake%' or title ilike '%breakfast%' then 'breakfast'
  when title ilike '%car wash%' then 'carwash' when title ilike '%bbq%' then 'bbq' when title ilike '%auction%' then 'auction'
  when title ilike '%carnival%' then 'carnival' when title ilike '%warriors day%' or title ilike '%game day%' then 'gameday' end
 where kind = 'event' and etype is null;
