-- Pub events (quiz nights, tournaments...) shown on the homepage.
-- Managed via the Supabase dashboard for now, like the menu.
create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  entry_fee_huf int check (entry_fee_huf >= 0),  -- null = free
  capacity int,                                  -- optional (players/teams)
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index on events (starts_at);

alter table events enable row level security;
create policy "published events are public" on events
  for select using (is_published);
