"use client";

import { useMemo, useState } from "react";
import { useCart } from "@/lib/cart";
import { formatHuf } from "@/lib/config";
import { ALLERGEN_IDS, ALLERGENS } from "@/lib/allergens";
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [avoid, setAvoid] = useState<number[]>([]);
  const { add, lines, setQuantity } = useCart();

  const inCategory = useMemo(
    () => items.filter((i) => i.category_id === activeId),
    [items, activeId],
  );
  const visible = useMemo(
    () =>
      avoid.length === 0
        ? inCategory
        : inCategory.filter(
            (i) => !(i.allergens ?? []).some((a) => avoid.includes(a)),
          ),
    [inCategory, avoid],
  );
  const hiddenCount = inCategory.length - visible.length;

  const toggleAvoid = (n: number) =>
    setAvoid((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n],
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

      <div className="mt-3">
        <button
          onClick={() => setFilterOpen((o) => !o)}
          className={`text-sm transition ${
            avoid.length > 0 ? "text-brass" : "text-fog hover:text-chalk"
          }`}
        >
          Allergénszűrő{avoid.length > 0 && ` (${avoid.length})`}{" "}
          {filterOpen ? "▴" : "▾"}
        </button>
        {filterOpen && (
          <div className="mt-2 rounded-xl border border-line p-3">
            <p className="text-xs text-fog-dim">
              Jelöld be, amire allergiás vagy — az azt tartalmazó tételeket
              elrejtjük.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ALLERGEN_IDS.map((n) => (
                <button
                  key={n}
                  onClick={() => toggleAvoid(n)}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    avoid.includes(n)
                      ? "bg-legend font-medium text-legend-ink"
                      : "border border-line-strong text-fog hover:text-chalk"
                  }`}
                >
                  {n} · {ALLERGENS[n]}
                </button>
              ))}
            </div>
            {avoid.length > 0 && (
              <button
                onClick={() => setAvoid([])}
                className="mt-2 text-xs text-fog underline hover:text-chalk"
              >
                Szűrő törlése
              </button>
            )}
          </div>
        )}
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
                {(item.allergens ?? []).length > 0 && (
                  <p className="mt-0.5 text-xs text-fog-dim">
                    Allergének:{" "}
                    {item.allergens.map((a) => ALLERGENS[a]).join(", ")}
                  </p>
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
        {hiddenCount > 0 && (
          <li className="py-3 text-center text-xs text-fog-dim">
            {hiddenCount} tétel elrejtve az allergénszűrő miatt.
          </li>
        )}
        {visible.length === 0 && (
          <li className="py-10 text-center text-sm text-fog-dim">
            {avoid.length > 0
              ? "Ebben a kategóriában minden tétel tartalmazza valamelyik kiszűrt allergént."
              : "Ebben a kategóriában most nincs elérhető tétel."}
          </li>
        )}
      </ul>
    </>
  );
}
