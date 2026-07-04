-- Invoicing (szamlazz.hu Szamla Agent).

-- VAT category per menu item. Everything starts at 27%; adjust per item
-- with the accountant (e.g. 5% for certain prepared food).
alter table menu_items add column vat_rate int not null default 27
  check (vat_rate in (0, 5, 18, 27));

-- Billing details collected at checkout; invoice number written back
-- after the invoice is issued on payment.
alter table orders add column billing_name text;
alter table orders add column billing_address text;
alter table orders add column invoice_number text;
