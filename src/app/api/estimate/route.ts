// Live wait-time preview for the checkout page. Only exposes a count-derived
// number, no order details — safe without auth (same shape as the public
// event signup counts).
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estimateReadyMinutes } from "@/lib/estimate";
import { runOrderSweeps } from "@/lib/orderSweep";

export async function GET() {
  // opportunistic sweep — covers the case where nobody has the staff
  // board open; every checkout page load hits this endpoint
  await runOrderSweeps().catch((e) => console.error("order sweep failed", e));

  const admin = createAdminClient();
  const { count } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("status", ["paid", "preparing"]);

  const queued = count ?? 0;
  return NextResponse.json({
    pickupMinutes: estimateReadyMinutes(queued, "pickup"),
    deliveryMinutes: estimateReadyMinutes(queued, "delivery"),
  });
}
