-- Staff roles. is_staff stays the gate; staff_role scopes what they can do:
--   admin  — everything (orders, menu, events)
--   konyha — order board: cook flow + sztornó / out-of-stock marking
--   futar  — order board: only delivery orders ready/out_for_delivery,
--            can hand over and complete, no cancel
-- Not in the user-updatable column grant (0005), so it stays dashboard-managed.
alter table profiles add column staff_role text not null default 'admin'
  check (staff_role in ('admin', 'konyha', 'futar'));
