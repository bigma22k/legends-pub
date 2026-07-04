-- Second payment provider (SimplePay / OTP Mobil) alongside Stripe.
alter table orders add column payment_provider text not null default 'stripe'
  check (payment_provider in ('stripe', 'simplepay'));
-- provider-side transaction id (SimplePay transactionId); Stripe keeps
-- using stripe_session_id
alter table orders add column payment_ref text;
