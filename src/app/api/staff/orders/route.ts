import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderStatus } from "@/lib/types";

const ACTIVE: OrderStatus[] = ["paid", "preparing", "ready", "out_for_delivery"];

const ALLOWED_NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  paid: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "out_for_delivery", "cancelled"],
  out_for_delivery: ["completed"],
};

/** 403 unless the session user has profiles.is_staff. */
async function requireStaff() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_staff")
    .eq("id", user.id)
    .maybeSingle();
  return profile?.is_staff ? user : null;
}

export async function GET() {
  if (!(await requireStaff())) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      "id, status, fulfillment, delivery_address, delivery_note, contact_phone, total_huf, created_at, order_items(id, name_snapshot, quantity)",
    )
    .in("status", ACTIVE)
    .order("created_at");
  if (error) {
    return NextResponse.json({ error: "Nem sikerült betölteni" }, { status: 500 });
  }
  return NextResponse.json({ orders: data });
}

export async function PATCH(req: Request) {
  if (!(await requireStaff())) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const { order_id, status } = (await req.json()) as {
    order_id?: string;
    status?: OrderStatus;
  };
  if (!order_id || !status) {
    return NextResponse.json({ error: "Hiányzó adat" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("status")
    .eq("id", order_id)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: "Nincs ilyen rendelés" }, { status: 404 });
  }
  if (!ALLOWED_NEXT[order.status as OrderStatus]?.includes(status)) {
    return NextResponse.json(
      { error: `Érvénytelen státuszváltás: ${order.status} → ${status}` },
      { status: 409 },
    );
  }

  const { error } = await admin
    .from("orders")
    .update({ status })
    .eq("id", order_id);
  if (error) {
    return NextResponse.json({ error: "Sikertelen módosítás" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
