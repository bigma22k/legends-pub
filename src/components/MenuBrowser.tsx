"use client";

import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/lib/cart";
import { ADDON_RULES, ADDON_SOURCE_SLUGS, formatHuf } from "@/lib/config";
import { ALLERGEN_IDS, ALLERGENS } from "@/lib/allergens";
import type { Category, MenuItem } from "@/lib/types";

export function MenuBrowser({
  categories,
  items,
  placeholderPaths = [],
}: {
  categories: Category[];
  items: MenuItem[];
  /** image_path values that are placeholder/missing files — shown without lightbox */
  placeholderPaths?: string[];
}) {
  const shownCategories = categories.filter(
    (c) => !ADDON_SOURCE_SLUGS.includes(c.slug),
  );
  const slugById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.slug])),
    [categories],
  );
  // Add-on items per source category, grouped by their description field
  // ("Sajt" / "Zöldség" / "Köret", ...); items within a group share a price.
  const addonGroupsBySource = useMemo(() => {
    const map = new Map<string, { label: string; items: MenuItem[] }[]>();
    for (const slug of ADDON_SOURCE_SLUGS) {
      const cat = categories.find((c) => c.slug === slug);
      const groups: { label: string; items: MenuItem[] }[] = [];
      for (const a of items.filter((i) => i.category_id === cat?.id)) {
        const label = a.description ?? "Egyéb";
        const group = groups.find((g) => g.label === label);
        if (group) group.items.push(a);
        else groups.push({ label, items: [a] });
      }
      map.set(slug, groups);
    }
    return map;
  }, [categories, items]);

  const [activeId, setActiveId] = useState<string | null>(
    shownCategories[0]?.id ?? null,
  );
  const [filterOpen, setFilterOpen] = useState(false);
  const [avoid, setAvoid] = useState<number[]>([]);
  // topping picker: which pizza is open + selected addon ids
  const [picker, setPicker] = useState<{ itemId: string; selected: string[] } | null>(null);
  // lightbox for expanded item photos
  const [expanded, setExpanded] = useState<{ src: string; name: string } | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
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
    lines
      .filter((l) => l.item.id === id)
      .reduce((n, l) => n + l.quantity, 0);

  const togglePickerAddon = (id: string, single: boolean) =>
    setPicker((p) =>
      p
        ? {
            ...p,
            selected: p.selected.includes(id)
              ? p.selected.filter((x) => x !== id)
              : single
                ? [id]
                : [...p.selected, id],
          }
        : p,
    );

  const confirmPicker = (item: MenuItem, sourceItems: MenuItem[]) => {
    const addons = sourceItems.filter((a) => picker?.selected.includes(a.id));
    add(item, addons);
    setPicker(null);
  };

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-2">
        {shownCategories.map((c) => (
          <button
            key={c.id}
            onClick={() => setActiveId(c.id)}
            className={`rounded-full px-4 py-2 text-sm transition ${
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
          const rules = ADDON_RULES[slugById.get(item.category_id) ?? ""];
          const addonGroups = rules
            ? (addonGroupsBySource.get(rules.source) ?? [])
            : [];
          const configurable = addonGroups.length > 0;
          const sourceItems = addonGroups.flatMap((g) => g.items);
          const qty = qtyOf(item.id);
          const pickerOpen = picker?.itemId === item.id;
          const pickerTotal = pickerOpen
            ? item.price_huf +
              sourceItems
                .filter((a) => picker.selected.includes(a.id))
                .reduce((s, a) => s + a.price_huf, 0)
            : item.price_huf;
          return (
            <li key={item.id} className="py-4">
              <div className="flex items-center justify-between gap-4">
                {item.image_path &&
                  (placeholderPaths.includes(item.image_path) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_path}
                      alt=""
                      loading="lazy"
                      onError={(e) => e.currentTarget.classList.add("hidden")}
                      className="h-16 w-16 shrink-0 rounded-xl border border-line object-cover"
                    />
                  ) : (
                    <button
                      onClick={() =>
                        setExpanded({ src: item.image_path!, name: item.name })
                      }
                      aria-label={`${item.name} fotó nagyítása`}
                      className="shrink-0 cursor-zoom-in transition hover:brightness-110"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_path}
                        alt=""
                        loading="lazy"
                        // hide on load failure; the ref covers errors that fired
                        // before hydration attached the onError handler
                        ref={(el) => {
                          if (el && el.complete && el.naturalWidth === 0) {
                            el.closest("button")?.classList.add("hidden");
                          }
                        }}
                        onError={(e) =>
                          e.currentTarget.closest("button")?.classList.add("hidden")
                        }
                        className="h-16 w-16 rounded-xl border border-line object-cover"
                      />
                    </button>
                  ))}
                <div className="min-w-0 grow">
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
                  {configurable ? (
                    <button
                      onClick={() =>
                        setPicker(
                          pickerOpen ? null : { itemId: item.id, selected: [] },
                        )
                      }
                      aria-label={`${item.name} kosárba`}
                      className={`relative flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition ${
                        pickerOpen
                          ? "border-brass text-brass"
                          : "border-line-strong hover:border-brass hover:text-brass"
                      }`}
                    >
                      +
                      {qty > 0 && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-felt px-1 text-[10px] font-semibold text-felt-ink">
                          {qty}
                        </span>
                      )}
                    </button>
                  ) : qty === 0 ? (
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
              </div>

              {pickerOpen && (
                <div className="mt-3 rounded-xl border border-line p-3">
                  <p className="text-xs text-fog-dim">{rules!.title}</p>
                  {addonGroups.map((g) => (
                    <div key={g.label} className="mt-3">
                      <p className="flex items-baseline justify-between border-b border-line pb-1 text-xs font-semibold uppercase tracking-wide text-fog">
                        <span>{g.label}</span>
                        <span className="font-normal normal-case">
                          +{formatHuf(g.items[0]?.price_huf ?? 0)}
                          {rules!.single ? "" : " / db"}
                        </span>
                      </p>
                      <div className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {g.items.map((a) => {
                          const checked = picker.selected.includes(a.id);
                          return (
                            <label
                              key={a.id}
                              className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-sm transition ${
                                checked ? "text-felt-ink" : "text-fog hover:text-chalk"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  togglePickerAddon(a.id, !!rules!.single)
                                }
                                className="h-4 w-4 accent-felt"
                              />
                              {a.name}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => confirmPicker(item, sourceItems)}
                    className="mt-3 w-full rounded-lg bg-felt py-2.5 text-sm font-semibold text-felt-ink transition hover:brightness-110"
                  >
                    Kosárba · {formatHuf(pickerTotal)}
                  </button>
                </div>
              )}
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

      {expanded && (
        <div
          role="dialog"
          aria-label={expanded.name}
          onClick={() => setExpanded(null)}
          className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center gap-3 bg-charcoal/90 p-5 backdrop-blur-sm"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={expanded.src}
            alt={expanded.name}
            className="lightbox-in max-h-[75vh] max-w-full rounded-2xl border border-line object-contain shadow-2xl"
          />
          <p className="text-lg font-medium text-chalk">{expanded.name}</p>
          <p className="text-xs text-fog-dim">Kattints a bezáráshoz (Esc)</p>
        </div>
      )}
    </>
  );
}
