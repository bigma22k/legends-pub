-- Estimated ready time, snapshotted at order creation (not recalculated
-- later — it's a one-time estimate, not a live-updating promise).
alter table orders add column estimated_ready_at timestamptz;
