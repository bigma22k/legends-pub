# Legends Pub — TODO & future plans

_Last updated: 2026-07-05_

## Blockers before launch

- [ ] **Run migrations 0010 + 0011** (`orders.estimated_ready_at`, `orders.cancel_reason`) in the SQL editor — checkout order-insert fails until then
- [ ] **Real photos**: replace placeholder JPGs in `public/menu/` (5) and `public/hero/` (4) — filenames in the README.txt of each folder; lightbox auto-activates for real photos
- [ ] **Google login config**: Google Cloud OAuth client + Supabase provider (steps in chat, redirect URI: `https://fkibsrbtlptzewherzmv.supabase.co/auth/v1/callback`); publish the consent screen before real users
- [ ] **Privacy policy**: fill the `[KITÖLTENDŐ]` company details in `/adatvedelem` and get a lawyer review
- [ ] **VAT rates**: confirm per-category ÁFA with the accountant (everything is 27% now; `menu_items.vat_rate` accepts 0/5/18/27)
- [ ] **Drink menu**: digitize the real drink list (Sörök/Koktélok/Röviditalok/Üdítők are placeholder data)
- [ ] Production deploy checklist: Vercel env vars, `NEXT_PUBLIC_SITE_URL`, Stripe live keys + dashboard webhook endpoint, Supabase auth redirect URLs for the prod domain

## Waiting on registrations (code fully wired, silently inactive)

- [ ] **SimplePay** — register merchant at simplepay.hu, fill `SIMPLEPAY_MERCHANT_ID` / `SIMPLEPAY_SECRET_KEY`, set IPN URL to `/api/webhooks/simplepay`, test in sandbox, then `SIMPLEPAY_SANDBOX=false`
- [ ] **szamlazz.hu** — register, generate Számla Agent key into `SZAMLAZZ_AGENT_KEY`, trial-run with their test account
- [ ] After both: full end-to-end payment + invoice test (test card 4242…, check e-számla email)

## Feature backlog (roughly by value)

1. **Guest checkout** — Supabase anonymous sign-ins; biggest conversion lever, login currently required to order
2. **Order status e-mails** — "átvehető / úton van" notifications via Resend free tier; realtime page only works while open
3. **Loyalty program** — points per paid order, redeemable discount line at checkout
4. **Facebook login** — heavy local demographic; checkbox in Supabase + FB app registration
5. **Staff TOTP 2FA** — authenticator-app second factor gating `/staff` (free, unlike the scrapped SMS route)
6. **Favorites / "a szokásosat"** — pinned items for one-tap reorder
7. **Menu admin: create/edit items** in the Pult Étlap tab (incl. VAT + allergens); today new items go through the Table Editor
8. **Burger/wrap menü dip choice** — printed menu includes 1 köret + 1 dip for +800 Ft; only the köret picker exists
9. **Paid event entry** — reuse Stripe checkout for tournament nevezési díj; no-shows stop being a problem
10. **Audit log** — who cancelled/sztornó'd which order (roles exist now: admin/konyha/futár)
11. **Global sign-out** ("kijelentkezés minden eszközről") on the account page
12. **Kitchen dashboard sound alert** on new paid order
13. **Event images** + Supabase Storage for poster-style cards

## Operational reminders

- Stripe CLI key expires **2026-10-01** — re-run `stripe login`, re-copy key
- `stripe listen --forward-to localhost:3000/api/webhooks/stripe` must run during local payment testing
- Catalog is live data now (orders reference it) — no re-seeding; changes via Pult admin or targeted updates
- Two Főételek items are currently flagged Elfogyott (csirkeszárny dishes) — revert in Pult if unintentional
- Havi burger: update `allergens` + description each month
- Delivery/pickup time estimate tuning lives in `src/lib/estimate.ts` (`ESTIMATE` constants) — adjust base/queue/delivery minutes once real kitchen speed is known
- Order sweeps (`src/lib/orderSweep.ts`): unpaid Stripe/SimplePay orders cancel after `PAYMENT_WINDOW_MS` (2 min, Stripe-verified before cancelling — no charge risk); paid orders not moved to "preparing" within `ACCEPT_WINDOW_MS` (2 min) auto-cancel + auto-refund (Stripe only — SimplePay refund API isn't built, logs a manual-refund warning). No cron exists yet — sweeps run opportunistically inside `/api/staff/orders` and `/api/estimate` GET, so they only fire while the staff board is open or a customer is on the checkout page. **2 minutes is very tight for real kitchen acceptance** — consider raising `ACCEPT_WINDOW_MS` once real service speed is known, to avoid auto-cancelling+refunding legitimate orders during a rush. Add a real Vercel Cron (needs Pro plan) hitting a dedicated sweep endpoint for guaranteed coverage independent of traffic.
