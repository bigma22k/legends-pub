"use client";

import { useCallback, useEffect, useState } from "react";
import { ORDER_STATUS_LABEL, formatHuf } from "@/lib/config";
import type { Fulfillment, OrderStatus, StaffRole } from "@/lib/types";

interface StaffOrder {
  id: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  delivery_address: string | null;
  delivery_note: string | null;
  contact_phone: string;
  total_huf: number;
  created_at: string;
  order_items: {
    id: string;
    menu_item_id: string;
    name_snapshot: string;
    quantity: number;
  }[];
}

const timeFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  hour: "2-digit",
  minute: "2-digit",
});

function nextAction(
  o: StaffOrder,
  role: StaffRole,
): { status: OrderStatus; label: string } | null {
  switch (o.status) {
    case "paid":
      return role === "futar" ? null : { status: "preparing", label: "Készítés" };
    case "preparing":
      return role === "futar" ? null : { status: "ready", label: "Elkészült" };
    case "ready":
      if (o.fulfillment === "pickup") {
        return role === "futar" ? null : { status: "completed", label: "Átvéve" };
      }
      return { status: "out_for_delivery", label: "Futárnak átadva" };
    case "out_for_delivery":
      return { status: "completed", label: "Kézbesítve" };
    default:
      return null;
  }
}

export function OrderBoard({ role }: { role: StaffRole }) {
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // "elfogyott" sztornó panel: which order + which items to delist
  const [cancelPanel, setCancelPanel] = useState<{
    orderId: string;
    checked: string[];
  } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/staff/orders");
    if (res.ok) setOrders((await res.json()).orders);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  async function setStatus(
    id: string,
    status: OrderStatus,
    outOfStockIds: string[] = [],
  ) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch("/api/staff/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: id,
          status,
          ...(outOfStockIds.length
            ? { out_of_stock_item_ids: outOfStockIds }
            : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Ismeretlen hiba");
      } else {
        setCancelPanel(null);
      }
      await load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <p className="mt-1 text-right text-xs text-fog-dim">10 mp-enként frissül</p>
      {error && (
        <p className="mt-4 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
          {error}
        </p>
      )}

      {orders === null ? (
        <p className="mt-6 text-fog">Betöltés…</p>
      ) : orders.length === 0 ? (
        <p className="mt-6 text-fog">
          {role === "futar" ? "Nincs kiszállítandó rendelés." : "Nincs aktív rendelés. 🍺"}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {orders.map((o) => {
            const action = nextAction(o, role);
            const canCancel =
              role !== "futar" && o.status !== "out_for_delivery";
            const panelOpen = cancelPanel?.orderId === o.id;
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
                  {canCancel && !panelOpen && (
                    <button
                      onClick={() =>
                        setCancelPanel({ orderId: o.id, checked: [] })
                      }
                      disabled={busy === o.id}
                      className="rounded-lg border border-line-strong px-4 py-2.5 text-sm text-fog transition hover:border-legend hover:text-[#F09595] disabled:opacity-40"
                    >
                      Sztornó
                    </button>
                  )}
                </div>

                {panelOpen && (
                  <div className="mt-3 rounded-xl border border-legend bg-legend-bg p-4">
                    <p className="text-sm text-[#F09595]">
                      Elfogyott valamelyik tétel? Jelöld be — a sztornóval
                      együtt levesszük az étlapról is.
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {[
                        ...new Map(
                          o.order_items.map((li) => [li.menu_item_id, li]),
                        ).values(),
                      ].map((li) => (
                        <label
                          key={li.menu_item_id}
                          className="flex cursor-pointer items-center gap-2.5 text-sm text-chalk"
                        >
                          <input
                            type="checkbox"
                            checked={cancelPanel.checked.includes(li.menu_item_id)}
                            onChange={() =>
                              setCancelPanel((p) =>
                                p
                                  ? {
                                      ...p,
                                      checked: p.checked.includes(li.menu_item_id)
                                        ? p.checked.filter(
                                            (x) => x !== li.menu_item_id,
                                          )
                                        : [...p.checked, li.menu_item_id],
                                    }
                                  : p,
                              )
                            }
                            className="h-4 w-4 accent-legend"
                          />
                          {li.name_snapshot}
                        </label>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <button
                        onClick={() =>
                          setStatus(o.id, "cancelled", cancelPanel.checked)
                        }
                        disabled={busy === o.id}
                        className="rounded-lg bg-legend px-4 py-2.5 text-sm font-semibold text-legend-ink transition hover:brightness-110 disabled:opacity-40"
                      >
                        {cancelPanel.checked.length > 0
                          ? `Sztornó + ${cancelPanel.checked.length} tétel elfogyott`
                          : "Sztornó"}
                      </button>
                      <button
                        onClick={() => setCancelPanel(null)}
                        disabled={busy === o.id}
                        className="text-sm text-fog underline hover:text-chalk"
                      >
                        Mégse
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
