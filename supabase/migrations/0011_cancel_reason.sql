-- Why an order got cancelled, so the tracking page can explain it and
-- staff can tell an automatic cancellation from a manual sztornó.
alter table orders add column cancel_reason text
  check (cancel_reason in ('staff', 'out_of_stock', 'payment_timeout', 'not_accepted'));
