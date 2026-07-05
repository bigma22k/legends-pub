import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import {
  ADDON_RULES,
  MAX_ADDONS_PER_LINE,
  ORDERING,
  deliveryFee,
  isInDeliveryZone,
} from "@/lib/config";
import { simplePayConfigured, startPayment } from "@/lib/simplepay";
import { estimateReadyMinutes } from "@/lib/estimate";
import type { Fulfillment } from "@/lib/types";

interface Body {
  lines: { id: string; quantity: number; addons?: string[] }[];
  fulfillment: Fulfillment;
  phone: string;
  address: string | null;
  note: string | null;
  payment?: "stripe" | "simplepay";
  billing_name?: string;
  billing_address?: string;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Bejelentkezés szükséges" }, { status: 401 });
  }

  const body = (await req.json()) as Body;
  if (!body.lines?.length) {
    return NextResponse.json({ error: "Üres kosár" }, { status: 400 });
  }
  const payment = body.payment ?? "stripe";
  if (payment === "simplepay" && !simplePayConfigured()) {
    return NextResponse.json({ error: "A SimplePay fizetés nem elérhető" }, { status: 400 });
  }
  if (body.fulfillment === "delivery" && !body.address) {
    return NextResponse.json({ error: "Hiányzó szállítási cím" }, { status: 400 });
  }
  if (body.fulfillment === "delivery" && !isInDeliveryZone(body.address!)) {
    return NextResponse.json(
      { error: "Sajnos jelenleg csak Zalaegerszeg területére szállítunk" },
      { status: 400 },
    );
  }
  if (!body.billing_name?.trim() || !body.billing_address?.trim()) {
    return NextResponse.json({ error: "Hiányzó számlázási adatok" }, { status: 400 });
  }

  const lines = body.lines.map((l) => ({
    ...l,
    addons: [...new Set(l.addons ?? [])],
  }));
  if (lines.some((l) => l.addons.length > MAX_ADDONS_PER_LINE)) {
    return NextResponse.json({ error: "Túl sok feltét egy tételen" }, { status: 400 });
  }

  // Never trust client prices: re-fetch base items and add-ons from DB
  const ids = [...new Set(lines.flatMap((l) => [l.id, ...l.addons]))];
  const { data: items, error: itemsError } = await supabase
    .from("menu_items")
    .select("id, name, price_huf, is_available, category_id")
    .in("id", ids);
  if (itemsError || !items || items.length !== ids.length) {
    return NextResponse.json({ error: "Érvénytelen tétel a kosárban" }, { status: 400 });
  }
  if (items.some((i) => !i.is_available)) {
    return NextResponse.json(
      { error: "Egy tétel időközben elfogyott — frissítsd a kosarat" },
      { status: 409 },
    );
  }

  // Add-ons must be allowed for the base item's category and come from the
  // rule's source category (kitchen sanity, not pricing)
  if (lines.some((l) => l.addons.length > 0)) {
    const { data: cats } = await supabase.from("categories").select("id, slug");
    const slugById = new Map((cats ?? []).map((c) => [c.id, c.slug]));
    for (const l of lines) {
      if (l.addons.length === 0) continue;
      const base = items.find((i) => i.id === l.id)!;
      const rules = ADDON_RULES[slugById.get(base.category_id) ?? ""];
      const valid =
        rules &&
        (!rules.single || l.addons.length <= 1) &&
        l.addons.every(
          (id) =>
            slugById.get(
              items.find((i) => i.id === id)?.category_id ?? "",
            ) === rules.source,
        );
      if (!valid) {
        return NextResponse.json({ error: "Érvénytelen feltét a kosárban" }, { status: 400 });
      }
    }
  }

  // One priced line per cart line: base item + its add-ons, combined
  const priced = lines.map((l) => {
    const item = items.find((i) => i.id === l.id)!;
    const addons = l.addons.map((id) => items.find((i) => i.id === id)!);
    const quantity = Math.max(1, Math.min(50, Math.floor(l.quantity)));
    const name =
      item.name + addons.map((a) => ` + ${a.name}`).join("");
    const unit_price_huf =
      item.price_huf + addons.reduce((s, a) => s + a.price_huf, 0);
    return { id: item.id, name, unit_price_huf, quantity, addon_ids: l.addons };
  });

  const subtotal = priced.reduce((s, p) => s + p.unit_price_huf * p.quantity, 0);
  if (body.fulfillment === "delivery" && subtotal < ORDERING.minDeliveryOrderHuf) {
    return NextResponse.json({ error: "A rendelés nem éri el a minimumot" }, { status: 400 });
  }
  const fee = body.fulfillment === "delivery" ? deliveryFee(subtotal) : 0;
  const total = subtotal + fee;

  // Snapshot a ready-time estimate from the current kitchen queue depth.
  // Public count, no RLS needed for the number, but the admin client is
  // already at hand for the provider-ref writes below.
  const { count: queuedOrders } = await createAdminClient()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("status", ["paid", "preparing"]);
  const estimatedReadyAt = new Date(
    Date.now() +
      estimateReadyMinutes(queuedOrders ?? 0, body.fulfillment) * 60_000,
  ).toISOString();

  // Create the pending order under the user's own RLS identity
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      user_id: user.id,
      fulfillment: body.fulfillment,
      delivery_address: body.address,
      delivery_note: body.note,
      contact_phone: body.phone,
      subtotal_huf: subtotal,
      delivery_fee_huf: fee,
      total_huf: total,
      payment_provider: payment,
      billing_name: body.billing_name.trim(),
      billing_address: body.billing_address.trim(),
      estimated_ready_at: estimatedReadyAt,
    })
    .select("id")
    .single();
  if (orderError || !order) {
    return NextResponse.json({ error: "Nem sikerült létrehozni a rendelést" }, { status: 500 });
  }

  const { error: linesError } = await supabase.from("order_items").insert(
    priced.map((p) => ({
      order_id: order.id,
      menu_item_id: p.id,
      name_snapshot: p.name,
      unit_price_huf: p.unit_price_huf,
      quantity: p.quantity,
      addon_menu_item_ids: p.addon_ids,
    })),
  );
  if (linesError) {
    return NextResponse.json({ error: "Nem sikerült menteni a tételeket" }, { status: 500 });
  }

  // Remember contact details for next-time prefill (best effort)
  await supabase
    .from("profiles")
    .update({
      phone: body.phone,
      ...(body.fulfillment === "delivery" ? { default_address: body.address } : {}),
    })
    .eq("id", user.id);

  const site = process.env.NEXT_PUBLIC_SITE_URL!;

  if (payment === "simplepay") {
    try {
      const { paymentUrl, transactionId } = await startPayment({
        orderRef: order.id,
        totalHuf: total,
        customerEmail: user.email ?? "",
        returnUrl: `${site}/api/payments/simplepay/return`,
      });
      // service role: users have no UPDATE policy on orders
      await createAdminClient()
        .from("orders")
        .update({ payment_ref: transactionId })
        .eq("id", order.id);
      return NextResponse.json({ url: paymentUrl });
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "SimplePay hiba" },
        { status: 502 },
      );
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email ?? undefined,
    // Stripe's own floor is 30 min — the real ~2 min cutoff for abandoned
    // payments is enforced by sweepUnpaidOrders() (lib/orderSweep.ts),
    // this just stops truly abandoned sessions lingering the default 24h.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    line_items: [
      ...priced.map((p) => ({
        price_data: {
          currency: ORDERING.currency,
          product_data: { name: p.name },
          unit_amount: ORDERING.toStripeAmount(p.unit_price_huf),
        },
        quantity: p.quantity,
      })),
      ...(fee > 0
        ? [{
            price_data: {
              currency: ORDERING.currency,
              product_data: { name: "Házhozszállítás" },
              unit_amount: ORDERING.toStripeAmount(fee),
            },
            quantity: 1,
          }]
        : []),
    ],
    metadata: { order_id: order.id },
    success_url: `${site}/orders/${order.id}?paid=1`,
    cancel_url: `${site}/checkout`,
  });

  // store the session id so the webhook can cross-check.
  // Service role: users have no UPDATE policy on orders, so the previous
  // user-client update was a silent no-op and paid orders stayed pending.
  await createAdminClient()
    .from("orders")
    .update({ stripe_session_id: session.id })
    .eq("id", order.id);

  return NextResponse.json({ url: session.url });
}
