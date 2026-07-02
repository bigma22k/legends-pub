"use client";

import { useMemo, useState } from "react";
import { useCart } from "@/lib/cart";
import { formatHuf } from "@/lib/config";
import type { Category, MenuItem } from "@/lib/types";

export function MenuBrowser({
  categories,
  items,
}: {
  categories: Category[];
  items: MenuItem[];
}) {
  const [activeId, setActiveId] = useState<string | null>(
    categories[0]?.id ?? null,
  );
  const { add, lines, setQuantity } = useCart();

  const visible = useMemo(
    () => items.filter((i) => i.category_id === activeId),
    [items, activeId],
  );

  const qtyOf = (id: string) =>
    lines.find((l) => l.item.id === id)?.quantity ?? 0;

  return (
    <>
      <div className="scrollbar-none -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setActiveId(c.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${
              c.id === activeId
                ? "bg-felt font-medium text-felt-ink"
                : "border border-line-strong text-fog hover:text-chalk"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-line">
        {visible.map((item) => {
          const qty = qtyOf(item.id);
          return (
            <li key={item.id} className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium">
                  {item.name}
                  {item.is_promo && (
                    <span className="ml-2 rounded-full bg-legend px-2 py-0.5 align-[2px] text-[10px] font-semibold tracking-wide text-legend-ink">
                      AKCIÓ
                    </span>
                  )}
                </p>
                {item.description && (
                  <p className="mt-0.5 text-sm text-fog-dim">{item.description}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-brass">
                  {formatHuf(item.price_huf)}
                </span>
                {qty === 0 ? (
                  <button
                    onClick={() => add(item)}
                    aria-label={`${item.name} kosárba`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong text-lg transition hover:border-brass hover:text-brass"
                  >
                    +
                  </button>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-brass px-1">
                    <button
                      onClick={() => setQuantity(item.id, qty - 1)}
                      aria-label="kevesebb"
                      className="h-9 w-8 text-lg text-brass"
                    >
                      −
                    </button>
                    <span className="min-w-4 text-center text-sm font-semibold">{qty}</span>
                    <button
                      onClick={() => add(item)}
                      aria-label="több"
                      className="h-9 w-8 text-lg text-brass"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="py-10 text-center text-sm text-fog-dim">
            Ebben a kategóriában most nincs elérhető tétel.
          </li>
        )}
      </ul>
    </>
  );
}
