"use client";

import { useEffect, useState } from "react";
import { formatHuf } from "@/lib/config";
import type { Category, MenuItem } from "@/lib/types";

type Patch = { price_huf?: number; is_available?: boolean; is_promo?: boolean };

function ItemRow({
  item,
  onPatch,
  busy,
}: {
  item: MenuItem;
  onPatch: (id: string, patch: Patch) => void;
  busy: boolean;
}) {
  const [price, setPrice] = useState(String(item.price_huf));
  useEffect(() => setPrice(String(item.price_huf)), [item.price_huf]);

  function commitPrice() {
    const p = parseInt(price, 10);
    if (Number.isInteger(p) && p > 0 && p !== item.price_huf) {
      onPatch(item.id, { price_huf: p });
    } else {
      setPrice(String(item.price_huf));
    }
  }

  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-3 py-2.5 ${
        item.is_available ? "" : "opacity-50"
      }`}
    >
      <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={price}
          disabled={busy}
          onChange={(e) => setPrice(e.target.value)}
          onBlur={commitPrice}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="w-24 rounded-lg border border-line-strong bg-panel px-2.5 py-1.5 text-right text-sm outline-none transition focus:border-brass"
          aria-label={`${item.name} ára`}
        />
        <span className="w-6 text-xs text-fog-dim">Ft</span>
        <button
          onClick={() => onPatch(item.id, { is_promo: !item.is_promo })}
          disabled={busy}
          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide transition ${
            item.is_promo
              ? "bg-legend text-legend-ink"
              : "border border-line-strong text-fog-dim hover:text-fog"
          }`}
        >
          AKCIÓ
        </button>
        <button
          onClick={() => onPatch(item.id, { is_available: !item.is_available })}
          disabled={busy}
          className={`w-24 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
            item.is_available
              ? "bg-felt text-felt-ink hover:brightness-110"
              : "border border-legend text-[#F09595]"
          }`}
        >
          {item.is_available ? "Elérhető" : "Elfogyott"}
        </button>
      </div>
    </li>
  );
}

export function MenuAdmin() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/staff/menu")
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.categories ?? []);
        setItems(d.items ?? []);
        setLoaded(true);
      });
  }, []);

  async function patch(id: string, body: Patch) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch("/api/staff/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Sikertelen mentés");
        return;
      }
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, ...body } : i)),
      );
    } finally {
      setBusyId(null);
    }
  }

  if (!loaded) return <p className="mt-6 text-fog">Betöltés…</p>;

  return (
    <>
      <p className="mt-1 text-xs text-fog-dim">
        Az ár Enterrel vagy kattintással máshova mentődik. A vendégek 5 percen
        belül látják a változást.
      </p>
      {error && (
        <p className="mt-4 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
          {error}
        </p>
      )}
      {categories.map((c) => {
        const catItems = items.filter((i) => i.category_id === c.id);
        if (catItems.length === 0) return null;
        return (
          <section key={c.id} className="mt-6">
            <h2 className="border-b border-line pb-1 text-2xl">{c.name}</h2>
            <ul className="divide-y divide-line">
              {catItems.map((i) => (
                <ItemRow
                  key={i.id}
                  item={i}
                  busy={busyId === i.id}
                  onPatch={patch}
                />
              ))}
            </ul>
          </section>
        );
      })}
      <p className="mt-6 text-xs text-fog-dim">
        Új tétel felvétele egyelőre a Supabase Table Editorban (menu_items) —
        árat, elérhetőséget és akciót itt tudsz állítani. Jelenlegi legolcsóbb
        tétel: {formatHuf(Math.min(...items.map((i) => i.price_huf)))}.
      </p>
    </>
  );
}
