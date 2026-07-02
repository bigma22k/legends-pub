# Legends Pub — Next.js + Supabase + Stripe

Online ordering (pickup + delivery) for Legends Pub Zalaegerszeg. Next.js 15 App Router, Tailwind v4, Supabase (Postgres + Auth + Realtime), Stripe Checkout.

## Architecture

```
Browser ── Next.js (Vercel)
             ├── / , /menu ........... ISR pages, menu read from Supabase (anon key, RLS public-read)
             ├── /checkout ........... client cart (localStorage) + fulfillment toggle
             ├── /api/checkout ....... re-prices cart from DB, inserts pending order (user RLS),
             │                         creates Stripe Checkout session (HUF)
             ├── Stripe Checkout ..... hosted payment page (SCA/3DS handled by Stripe)
             ├── /api/webhooks/stripe  verifies signature, service-role update: pending -> paid
             └── /orders/[id] ........ realtime status via Supabase channel (paid -> preparing -> ...)
```

Key security decisions:
- Client never sends prices — the checkout route re-fetches every item from the DB.
- Orders are inserted with the user's own session (RLS: only own orders, only `pending`).
- Status transitions happen only through the webhook / staff tooling using the service role key.
- Stripe webhook signature is verified; `stripe_session_id` is cross-checked on update.

## Setup

### 1. Supabase
1. Create a project at supabase.com.
2. Run `supabase/migrations/0001_init.sql` in the SQL editor, then `supabase/seed.sql`.
3. Auth -> Providers: enable Email (magic link) and optionally Google (add OAuth credentials).
4. Auth -> URL configuration: add `http://localhost:3000/auth/callback` (and your prod URL).
5. Copy Project URL, anon key, and service role key into `.env.local`.

### 2. Stripe
1. Get test API keys from the Stripe dashboard.
2. Local webhook forwarding:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
   Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`.
3. Note on HUF: Stripe requires HUF amounts in fillér and divisible by 100 —
   `ORDERING.toStripeAmount` handles this (forint × 100).

### 3. Run
```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
```

## Business rules (src/lib/config.ts)
- Delivery fee: 990 Ft, free over 12 000 Ft
- Delivery minimum order: 5 000 Ft
- Currency: HUF, integer forint everywhere in the DB

## What's deliberately not here yet
- Staff/kitchen dashboard (update order status: preparing/ready/out_for_delivery) —
  next milestone; a simple protected route using the service role via server actions.
- Delivery zone validation (address is free text for now).
- ÁFA/invoice generation (szamlazz.hu or Billingo API integration).
- Menu admin UI — edit via Supabase dashboard for now.
