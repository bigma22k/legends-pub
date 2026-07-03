-- Account + staff features.

-- Staff flag: set manually in the dashboard (Table Editor -> profiles).
alter table profiles add column is_staff boolean not null default false;

-- Users may edit their own contact data but NOT is_staff:
-- the RLS policy is row-level, so restrict columns via grants.
revoke update on table profiles from authenticated, anon;
grant update (full_name, phone, default_address) on table profiles to authenticated;

-- Remember which add-ons a line had, so orders can be re-ordered faithfully.
alter table order_items add column addon_menu_item_ids uuid[] not null default '{}';
