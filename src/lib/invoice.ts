// Issue the invoice for a paid order (idempotent, best-effort).
// Called from the payment webhooks; failures are logged, never block the
// payment confirmation — the invoice can be re-issued by calling again.
import { createAdminClient } from "./supabase/admin";
import { createInvoice, szamlazzConfigured } from "./szamlazz";

/** Split a free-text Hungarian address into zip/city/street for the invoice. */
function parseAddress(raw: string) {
  const zip = raw.match(/\b\d{4}\b/)?.[0] ?? "8900";
  const cleaned = raw.replace(/\b\d{4}\b/, "").trim().replace(/^,\s*/, "");
  const parts = cleaned.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { zip, city: parts[0], address: parts.slice(1).join(", ") };
  }
  return { zip, city: "Zalaegerszeg", address: cleaned || raw };
}

export async function createInvoiceForOrder(orderId: string): Promise<void> {
  if (!szamlazzConfigured()) return;

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order || order.status !== "paid" || order.invoice_number) return;

  const { data: userRes } = await admin.auth.admin.getUserById(order.user_id);
  const email = userRes?.user?.email ?? "";

  // VAT rate comes from the current menu item; combined lines (item +
  // add-ons) use the base item's rate. Everything is 27% today.
  const itemIds = order.order_items.map(
    (li: { menu_item_id: string }) => li.menu_item_id,
  );
  const { data: menuRows } = await admin
    .from("menu_items")
    .select("id, vat_rate")
    .in("id", itemIds);
  const vatById = new Map(
    (menuRows ?? []).map((m: { id: string; vat_rate: number }) => [m.id, m.vat_rate]),
  );

  const lines = order.order_items.map(
    (li: {
      menu_item_id: string;
      name_snapshot: string;
      unit_price_huf: number;
      quantity: number;
    }) => ({
      name: li.name_snapshot,
      quantity: li.quantity,
      grossUnitHuf: li.unit_price_huf,
      vatRate: vatById.get(li.menu_item_id) ?? 27,
    }),
  );
  if (order.delivery_fee_huf > 0) {
    lines.push({
      name: "Házhozszállítás",
      quantity: 1,
      grossUnitHuf: order.delivery_fee_huf,
      vatRate: 27,
    });
  }

  const addr = parseAddress(
    order.billing_address ?? order.delivery_address ?? "Zalaegerszeg",
  );
  const invoiceNumber = await createInvoice({
    orderRef: order.id,
    paymentMethod:
      order.payment_provider === "simplepay" ? "SimplePay" : "Bankkártya",
    buyer: {
      name: order.billing_name ?? "Vendég",
      ...addr,
      email,
    },
    lines,
  });

  await admin
    .from("orders")
    .update({ invoice_number: invoiceNumber })
    .eq("id", orderId);
}
