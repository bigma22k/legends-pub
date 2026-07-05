import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/staff";
import { runOrderSweeps } from "@/lib/orderSweep";
import type { Fulfillment, OrderStatus, StaffRole } from "@/lib/types";

const ACTIVE: OrderStatus[] = ["paid", "preparing", "ready", "out_for_delivery"];

function allowedNext(
  role: StaffRole,
  status: OrderStatus,
  fulfillment: Fulfillment,
): OrderStatus[] {
  const base: Partial<Record<OrderStatus, OrderStatus[]>> = {
    paid: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready:
      fulfillment === "pickup"
        ? ["completed", "cancelled"]
        : ["out_for_delivery", "cancelled"],
    out_for_delivery: ["completed"],
  };
  const all = base[status] ?? [];
  if (role === "futar") {
    // couriers only move deliveries along, never cancel
    return all.filter(
      (s) =>
        fulfillment === "delivery" &&
        ((status === "ready" && s === "out_for_delivery") ||
          (status === "out_for_delivery" && s === "completed")),
    );
  }
  return all; // admin and konyha share the full flow
}

export async function GET() {
  const staff = await requireStaff();
  if (!staff) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  // opportunistic sweep — no cron infra, so this piggybacks on the board's
  // own 10s poll while staff has it open
  await runOrderSweeps().catch((e) => console.error("order sweep failed", e));

  const admin = createAdminClient();
  let query = admin
    .from("orders")
    .select(
      "id, status, fulfillment, delivery_address, delivery_note, contact_phone, total_huf, created_at, order_items(id, menu_item_id, name_snapshot, quantity)",
    )
    .in(
      "status",
      staff.role === "futar" ? ["ready", "out_for_delivery"] : ACTIVE,
    )
    .order("created_at");
  if (staff.role === "futar") {
    query = query.eq("fulfillment", "delivery");
  }
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Nem sikerült betölteni" }, { status: 500 });
  }
  return NextResponse.json({ orders: data, role: staff.role });
}

export async function PATCH(req: Request) {
  const staff = await requireStaff();
  if (!staff) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const { order_id, status, out_of_stock_item_ids } = (await req.json()) as {
    order_id?: string;
    status?: OrderStatus;
    out_of_stock_item_ids?: string[];
  };
  if (!order_id || !status) {
    return NextResponse.json({ error: "Hiányzó adat" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("status, fulfillment, order_items(menu_item_id)")
    .eq("id", order_id)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: "Nincs ilyen rendelés" }, { status: 404 });
  }
  if (
    !allowedNext(
      staff.role,
      order.status as OrderStatus,
      order.fulfillment as Fulfillment,
    ).includes(status)
  ) {
    return NextResponse.json(
      { error: `Érvénytelen státuszváltás: ${order.status} → ${status}` },
      { status: 409 },
    );
  }

  // "elfogyott" sztornó: also pull the selected items off the menu
  if (out_of_stock_item_ids?.length) {
    if (staff.role === "futar" || status !== "cancelled") {
      return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
    }
    const orderItemIds = new Set(
      order.order_items.map((li: { menu_item_id: string }) => li.menu_item_id),
    );
    if (!out_of_stock_item_ids.every((id) => orderItemIds.has(id))) {
      return NextResponse.json(
        { error: "A tétel nem része a rendelésnek" },
        { status: 400 },
      );
    }
    await admin
      .from("menu_items")
      .update({ is_available: false })
      .in("id", out_of_stock_item_ids);
  }

  const { error } = await admin
    .from("orders")
    .update({
      status,
      ...(status === "cancelled"
        ? {
            cancel_reason:
              out_of_stock_item_ids && out_of_stock_item_ids.length > 0
                ? "out_of_stock"
                : "staff",
          }
        : {}),
    })
    .eq("id", order_id);
  if (error) {
    return NextResponse.json({ error: "Sikertelen módosítás" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
