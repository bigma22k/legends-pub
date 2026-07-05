// Customer lands here coming back from the SimplePay hosted page.
// A successful payment is confirmed by the IPN, not this route. But a
// definitive failure/timeout/cancel signal is only available here (SimplePay's
// signed back-reference), so we act on it directly instead of waiting on a
// blind clock — the same "verify before cancelling" principle as the
// Stripe payment-window sweep.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseBackRef } from "@/lib/simplepay";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const site = process.env.NEXT_PUBLIC_SITE_URL!;
  const r = url.searchParams.get("r");
  const s = url.searchParams.get("s");
  const ref = r && s ? parseBackRef(r, s) : null;

  if (!ref) {
    return NextResponse.redirect(`${site}/checkout?simplepay=invalid`);
  }
  if (ref.e === "SUCCESS") {
    return NextResponse.redirect(`${site}/orders/${ref.o}?paid=1`);
  }

  // FAIL / TIMEOUT / CANCEL: no charge went through — safe to cancel now
  // rather than leave the order pending until some later sweep.
  await createAdminClient()
    .from("orders")
    .update({ status: "cancelled", cancel_reason: "payment_timeout" })
    .eq("id", ref.o)
    .eq("status", "pending");

  return NextResponse.redirect(
    `${site}/checkout?simplepay=${ref.e.toLowerCase()}`,
  );
}
