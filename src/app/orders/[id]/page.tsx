"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Header } from "@/components/Header";
import { createClient } from "@/lib/supabase/client";
import { ORDER_STATUS_LABEL, formatHuf } from "@/lib/config";
import { formatEstimate } from "@/lib/estimate";
import { useCart } from "@/lib/cart";
import type { Fulfillment, OrderStatus } from "@/lib/types";

interface OrderRow {
  id: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  delivery_address: string | null;
  subtotal_huf: number;
  delivery_fee_huf: number;
  total_huf: number;
  invoice_number: string | null;
  estimated_ready_at: string | null;
  cancel_reason: "staff" | "out_of_stock" | "payment_timeout" | "not_accepted" | null;
  created_at: string;
}

const CANCEL_NOTE: Record<string, string> = {
  payment_timeout:
    "A fizetés nem érkezett meg időben, ezért töröltük a rendelést — nem történt terhelés.",
  not_accepted:
    "Sajnos nem sikerült időben elfogadnunk a rendelésed. A kifizetett összeget visszatérítjük.",
  out_of_stock:
    "Sajnos időközben elfogyott valamelyik tétel, ezért töröltük a rendelést. Ha már fizettél, a visszatérítésről a pub munkatársai gondoskodnak.",
};

interface LineRow {
  id: string;
  name_snapshot: string;
  unit_price_huf: number;
  quantity: number;
}

const STATUS_LABEL: Record<OrderStatus, string> = ORDER_STATUS_LABEL;

const FLOW: Record<Fulfillment, OrderStatus[]> = {
  pickup: ["paid", "preparing", "ready", "completed"],
  delivery: ["paid", "preparing", "out_for_delivery", "completed"],
};

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [lines, setLines] = useState<LineRow[]>([]);
  const [notFound, setNotFound] = useState(false);
  const { clear } = useCart();

  useEffect(() => {
    // arriving here from Stripe success means the cart is done
    if (new URLSearchParams(location.search).get("paid")) clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      const [{ data: o }, { data: li }] = await Promise.all([
        supabase.from("orders").select("*").eq("id", id).single(),
        supabase.from("order_items").select("*").eq("order_id", id),
      ]);
      if (!o) { setNotFound(true); return; }
      setOrder(o as OrderRow);
      setLines((li ?? []) as LineRow[]);
    }
    load();

    const channel = supabase
      .channel(`order-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` },
        (payload) => setOrder(payload.new as OrderRow),
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  if (notFound) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 pt-14">
          <h1 className="text-4xl">Rendelés nem található</h1>
          <p className="mt-3 text-fog">Lehet, hogy másik fiókkal adtad le.</p>
        </main>
      </>
    );
  }

  if (!order) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 pt-14 text-fog">Betöltés…</main>
      </>
    );
  }

  const flow = FLOW[order.fulfillment];
  const activeIdx = flow.indexOf(order.status);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-5 pb-24 pt-8">
        <h1 className="text-4xl">Rendelésed</h1>
        <p className="mt-1 text-sm text-fog-dim">#{order.id.slice(0, 8)}</p>

        <div className="mt-6 rounded-xl border border-line bg-panel p-5">
          <p className="text-lg font-semibold text-brass">
            {STATUS_LABEL[order.status]}
          </p>
          {order.status === "cancelled" && order.cancel_reason && CANCEL_NOTE[order.cancel_reason] && (
            <p className="mt-2 text-sm text-fog">
              {CANCEL_NOTE[order.cancel_reason]}
            </p>
          )}
          {order.status !== "cancelled" && order.status !== "pending" && (
            <ol className="mt-4 flex items-center gap-1.5">
              {flow.map((s, i) => (
                <li
                  key={s}
                  className={`h-1.5 flex-1 rounded-full ${
                    i <= activeIdx ? "bg-felt" : "bg-line"
                  }`}
                  aria-label={STATUS_LABEL[s]}
                />
              ))}
            </ol>
          )}
          <p className="mt-4 text-sm text-fog">
            {order.fulfillment === "pickup"
              ? "Elvitel: Vizslaparki út 48."
              : `Szállítás: ${order.delivery_address}`}
          </p>
          {order.estimated_ready_at &&
            !["completed", "cancelled"].includes(order.status) && (
              <p className="mt-1 text-sm text-fog">
                Várható {order.fulfillment === "pickup" ? "átvétel" : "kiszállítás"}:{" "}
                <span className="font-medium text-chalk">
                  {formatEstimate(order.estimated_ready_at)}
                </span>
              </p>
            )}
          {order.invoice_number && (
            <p className="mt-2 text-xs text-fog-dim">
              Számla: {order.invoice_number} — e-mailben elküldve.
            </p>
          )}
        </div>

        <ul className="mt-6 divide-y divide-line">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between py-3 text-sm">
              <span>{l.quantity} × {l.name_snapshot}</span>
              <span className="text-fog">{formatHuf(l.unit_price_huf * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          {order.delivery_fee_huf > 0 && (
            <p className="flex justify-between text-fog">
              <span>Szállítás</span><span>{formatHuf(order.delivery_fee_huf)}</span>
            </p>
          )}
          <p className="flex justify-between font-semibold">
            <span>Összesen</span>
            <span className="text-brass">{formatHuf(order.total_huf)}</span>
          </p>
        </div>
      </main>
    </>
  );
}
