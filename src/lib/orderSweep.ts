// Two time-boxed safeguards around payment, both run opportunistically
// (no cron infra) whenever the staff board or the checkout page is hit.
//
// 1. Payment window: a Stripe Checkout session that's sat unpaid for
//    PAYMENT_WINDOW_MS gets cancelled — but only after asking Stripe
//    directly whether it actually completed. This avoids the race where
//    a customer finishes paying right as the clock runs out: we'd rather
//    self-heal a missed webhook (mark it paid) than cancel a paid order.
// 2. Acceptance window: a *paid* order the kitchen hasn't started
//    (paid -> preparing) within ACCEPT_WINDOW_MS gets cancelled and
//    automatically refunded (Stripe only for now) — the customer already
//    paid, so a miss on our side shouldn't cost them.
import { createAdminClient } from "./supabase/admin";
import { stripe } from "./stripe";

export const PAYMENT_WINDOW_MS = 2 * 60 * 1000;
export const ACCEPT_WINDOW_MS = 5 * 60 * 1000;

export async function sweepUnpaidOrders(): Promise<void> {
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - PAYMENT_WINDOW_MS).toISOString();

  const { data: stale } = await admin
    .from("orders")
    .select("id, payment_provider, stripe_session_id")
    .eq("status", "pending")
    .lt("created_at", cutoff);

  for (const order of stale ?? []) {
    if (order.payment_provider === "stripe" && order.stripe_session_id) {
      try {
        const session = await stripe.checkout.sessions.retrieve(
          order.stripe_session_id,
        );
        if (session.payment_status === "paid") {
          // payment landed but our webhook hasn't caught up yet — don't
          // cancel a paid order, self-heal it instead
          await admin
            .from("orders")
            .update({ status: "paid" })
            .eq("id", order.id)
            .eq("status", "pending");
          continue;
        }
      } catch (e) {
        console.error("stripe session check failed for order", order.id, e);
        continue; // unsure — try again on the next sweep rather than guess
      }
    }
    // no verified payment after the window: safe to cancel, no charge exists
    await admin
      .from("orders")
      .update({ status: "cancelled", cancel_reason: "payment_timeout" })
      .eq("id", order.id)
      .eq("status", "pending");
  }
}

export async function sweepUnacceptedOrders(): Promise<void> {
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - ACCEPT_WINDOW_MS).toISOString();

  const { data: stale } = await admin
    .from("orders")
    .select("id, payment_provider, stripe_session_id")
    .eq("status", "paid")
    .lt("updated_at", cutoff);

  for (const order of stale ?? []) {
    // claim the cancellation first — if staff accepted between our SELECT
    // and this UPDATE, status is no longer 'paid' and this affects 0 rows,
    // so we never refund an order the kitchen already started
    const { data: claimed } = await admin
      .from("orders")
      .update({ status: "cancelled", cancel_reason: "not_accepted" })
      .eq("id", order.id)
      .eq("status", "paid")
      .select("id");
    if (!claimed || claimed.length === 0) continue;

    if (order.payment_provider === "stripe" && order.stripe_session_id) {
      try {
        const session = await stripe.checkout.sessions.retrieve(
          order.stripe_session_id,
        );
        if (typeof session.payment_intent === "string") {
          await stripe.refunds.create({ payment_intent: session.payment_intent });
        }
      } catch (e) {
        console.error("auto-refund failed for order", order.id, e);
      }
    } else if (order.payment_provider === "simplepay") {
      // SimplePay has no refund API wired up yet — needs manual refund
      console.error(
        "order",
        order.id,
        "auto-cancelled (not accepted in time) — SimplePay refund must be issued manually",
      );
    }
  }
}

export async function runOrderSweeps(): Promise<void> {
  await sweepUnpaidOrders();
  await sweepUnacceptedOrders();
}
