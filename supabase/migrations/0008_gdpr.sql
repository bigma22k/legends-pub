-- GDPR: deleting an account keeps orders (accounting/invoice trail) but
-- detaches and anonymizes them. user_id becomes nullable so deleting the
-- auth user leaves orphaned-but-preserved order rows.
alter table orders alter column user_id drop not null;
alter table orders drop constraint orders_user_id_fkey;
alter table orders add constraint orders_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;
