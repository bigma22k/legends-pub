import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createInvoiceForOrder } from "@/lib/invoice";

export async function POST(req: Request) {
  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session.metadata?.order_id;
    if (orderId) {
      const admin = createAdminClient();
      await admin
        .from("orders")
        .update({ status: "paid" })
        .eq("id", orderId)
        .eq("stripe_session_id", session.id)
        .eq("status", "pending");
      // best effort — a failed invoice must not fail the payment webhook
      await createInvoiceForOrder(orderId).catch((e) =>
        console.error("invoice failed for order", orderId, e),
      );
    }
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object;
    const orderId = session.metadata?.order_id;
    if (orderId) {
      const admin = createAdminClient();
      await admin
        .from("orders")
        .update({ status: "cancelled", cancel_reason: "payment_timeout" })
        .eq("id", orderId)
        .eq("status", "pending");
    }
  }

  return NextResponse.json({ received: true });
}
