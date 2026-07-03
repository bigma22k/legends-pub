"use client";

import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { ORDER_STATUS_LABEL, formatHuf } from "@/lib/config";
import type { Fulfillment, OrderStatus } from "@/lib/types";

interface StaffOrder {
  id: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  delivery_address: string | null;
  delivery_note: string | null;
  contact_phone: string;
  total_huf: number;
  created_at: string;
  order_items: { id: string; name_snapshot: string; quantity: number }[];
}

const timeFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  hour: "2-digit",
  minute: "2-digit",
});

function nextAction(o: StaffOrder): { status: OrderStatus; label: string } | null {
  switch (o.status) {
    case "paid":
      return { status: "preparing", label: "Készítés" };
    case "preparing":
      return { status: "ready", label: "Elkészült" };
    case "ready":
      return o.fulfillment === "pickup"
        ? { status: "completed", label: "Átvéve" }
        : { status: "out_for_delivery", label: "Futárnak átadva" };
    case "out_for_delivery":
      return { status: "completed", label: "Kézbesítve" };
    default:
      return null;
  }
}

export default function StaffPage() {
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/staff/orders");
    if (res.status === 403) {
      setForbidden(true);
      return;
    }
    if (res.ok) setOrders((await res.json()).orders);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  async function setStatus(id: string, status: OrderStatus) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch("/api/staff/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: id, status }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Ismeretlen hiba");
      }
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (forbidden) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 pt-14">
          <h1 className="text-4xl">Konyha</h1>
          <p className="mt-3 text-fog">
            Ehhez az oldalhoz személyzeti jogosultság kell. Kérj hozzáférést a
            tulajdonostól.
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-8">
        <div className="flex items-baseline justify-between">
          <h1 className="text-4xl">Konyha</h1>
          <p className="text-xs text-fog-dim">10 mp-enként frissül</p>
        </div>
        {error && (
          <p className="mt-4 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
            {error}
          </p>
        )}

        {orders === null ? (
          <p className="mt-6 text-fog">Betöltés…</p>
        ) : orders.length === 0 ? (
          <p className="mt-6 text-fog">Nincs aktív rendelés. 🍺</p>
        ) : (
          <ul className="mt-6 space-y-4">
            {orders.map((o) => {
              const action = nextAction(o);
              return (
                <li key={o.id} className="rounded-2xl border border-line bg-panel p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold">
                      #{o.id.slice(0, 8)}
                      <span className="ml-3 text-sm font-normal text-fog">
                        {timeFmt.format(new Date(o.created_at))}
                      </span>
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        o.status === "paid"
                          ? "bg-legend text-legend-ink"
                          : "bg-felt text-felt-ink"
                      }`}
                    >
                      {ORDER_STATUS_LABEL[o.status]}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-1 text-sm">
                    {o.order_items.map((li) => (
                      <li key={li.id}>
                        <span className="font-semibold text-brass">{li.quantity} ×</span>{" "}
                        {li.name_snapshot}
                      </li>
                    ))}
                  </ul>

                  <p className="mt-3 text-xs text-fog">
                    {o.fulfillment === "pickup"
                      ? "Elvitel"
                      : `Szállítás: ${o.delivery_address}`}
                    {" · "}
                    {o.contact_phone}
                    {o.delivery_note ? ` · ${o.delivery_note}` : ""}
                    {" · "}
                    {formatHuf(o.total_huf)}
                  </p>

                  <div className="mt-4 flex items-center gap-3">
                    {action && (
                      <button
                        onClick={() => setStatus(o.id, action.status)}
                        disabled={busy === o.id}
                        className="rounded-lg bg-felt px-5 py-2.5 text-sm font-semibold text-felt-ink transition hover:brightness-110 disabled:opacity-40"
                      >
                        {action.label}
                      </button>
                    )}
                    {o.status !== "out_for_delivery" && (
                      <button
                        onClick={() => setStatus(o.id, "cancelled")}
                        disabled={busy === o.id}
                        className="rounded-lg border border-line-strong px-4 py-2.5 text-sm text-fog transition hover:border-legend hover:text-[#F09595] disabled:opacity-40"
                      >
                        Sztornó
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
