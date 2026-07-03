-- Event RSVP + weekly recurrence.

-- 'weekly' repeats the event every 7 days from starts_at; null = one-off
alter table events add column recurrence text check (recurrence in ('weekly'));

create table event_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  occurs_on date not null,   -- which occurrence (Budapest date), for recurring events
  created_at timestamptz not null default now(),
  unique (event_id, user_id, occurs_on)
);
create index on event_signups (event_id, occurs_on);

alter table event_signups enable row level security;
create policy "own signups read" on event_signups
  for select using (auth.uid() = user_id);
create policy "own signups insert" on event_signups
  for insert with check (auth.uid() = user_id);
create policy "own signups delete" on event_signups
  for delete using (auth.uid() = user_id);

-- Capacity check. Security definer so it can count all signups (RLS would
-- hide other users' rows); the FOR UPDATE lock serializes concurrent signups.
create or replace function enforce_event_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; cnt int;
begin
  select capacity into cap from events where id = new.event_id for update;
  if cap is not null then
    select count(*) into cnt from event_signups
      where event_id = new.event_id and occurs_on = new.occurs_on;
    if cnt >= cap then
      raise exception 'EVENT_FULL';
    end if;
  end if;
  return new;
end $$;
create trigger event_signups_capacity before insert on event_signups
  for each row execute function enforce_event_capacity();

-- Public headcounts without exposing who signed up.
create or replace function event_signup_counts()
returns table (event_id uuid, occurs_on date, signups int)
language sql security definer set search_path = public stable as $$
  select event_id, occurs_on, count(*)::int
  from event_signups
  where occurs_on >= current_date
  group by event_id, occurs_on
$$;
grant execute on function event_signup_counts() to anon, authenticated;
