-- Legends Pub: schema, RLS, triggers
create type fulfillment_type as enum ('pickup', 'delivery');
create type order_status as enum (
  'pending',          -- created, awaiting payment
  'paid',             -- Stripe webhook confirmed
  'preparing',
  'ready',            -- pickup: ready at the bar
  'out_for_delivery', -- delivery only
  'completed',
  'cancelled'
);

-- ---------- catalog ----------
create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  sort_order int not null default 0
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete cascade,
  name text not null,
  description text,
  price_huf int not null check (price_huf > 0),
  is_available boolean not null default true,
  is_promo boolean not null default false,   -- red AKCIO badge
  image_path text,                            -- Supabase storage path, optional
  sort_order int not null default 0
);
create index on menu_items (category_id, sort_order);

-- ---------- users ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  default_address text,
  created_at timestamptz not null default now()
);

create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- orders ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  status order_status not null default 'pending',
  fulfillment fulfillment_type not null,
  -- delivery details (null for pickup)
  delivery_address text,
  delivery_note text,
  contact_phone text not null,
  -- money, all in HUF (integer forint)
  subtotal_huf int not null check (subtotal_huf >= 0),
  delivery_fee_huf int not null default 0,
  total_huf int not null check (total_huf >= 0),
  stripe_session_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_needs_address
    check (fulfillment = 'pickup' or delivery_address is not null)
);
create index on orders (user_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id),
  name_snapshot text not null,       -- name at time of order
  unit_price_huf int not null,       -- price at time of order
  quantity int not null check (quantity > 0)
);
create index on order_items (order_id);

create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger orders_touch before update on orders
  for each row execute function touch_updated_at();

-- ---------- RLS ----------
alter table categories enable row level security;
alter table menu_items enable row level security;
alter table profiles enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

-- catalog is public read; writes only via service role / dashboard
create policy "categories are public" on categories
  for select using (true);
create policy "menu is public" on menu_items
  for select using (true);

create policy "own profile read" on profiles
  for select using (auth.uid() = id);
create policy "own profile update" on profiles
  for update using (auth.uid() = id);

-- orders: users see and create their own; status changes only via service role
create policy "own orders read" on orders
  for select using (auth.uid() = user_id);
create policy "own orders insert" on orders
  for insert with check (auth.uid() = user_id and status = 'pending');

create policy "own order items read" on order_items
  for select using (
    exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid())
  );
create policy "own order items insert" on order_items
  for insert with check (
    exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid() and o.status = 'pending')
  );

-- realtime on order status for the tracking page
alter publication supabase_realtime add table orders;
