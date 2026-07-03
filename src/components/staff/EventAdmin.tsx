"use client";

import { useCallback, useEffect, useState } from "react";
import { formatHuf } from "@/lib/config";
import type { PubEvent } from "@/lib/types";

type StaffEvent = PubEvent & { next_iso: string | null; signups: number };

const whenFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  dateStyle: "medium",
  timeStyle: "short",
});

const inputCls =
  "mt-1 w-full rounded-lg border border-line-strong bg-panel px-3 py-2.5 text-sm outline-none transition focus:border-brass";

export function EventAdmin() {
  const [events, setEvents] = useState<StaffEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // create form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [fee, setFee] = useState("");
  const [capacity, setCapacity] = useState("");
  const [weekly, setWeekly] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/staff/events");
    if (res.ok) setEvents((await res.json()).events);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function create() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          starts_at: new Date(startsAt).toISOString(),
          entry_fee_huf: fee ? parseInt(fee, 10) : null,
          capacity: capacity ? parseInt(capacity, 10) : null,
          recurrence: weekly ? "weekly" : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Sikertelen létrehozás");
        return;
      }
      setTitle(""); setDescription(""); setStartsAt("");
      setFee(""); setCapacity(""); setWeekly(false);
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function togglePublish(e: StaffEvent) {
    setBusyId(e.id);
    try {
      await fetch("/api/staff/events", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.id, is_published: !e.is_published }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(e: StaffEvent) {
    if (!confirm(`Biztosan törlöd: ${e.title}? A nevezések is törlődnek.`)) return;
    setBusyId(e.id);
    try {
      await fetch("/api/staff/events", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.id }),
      });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {error && (
        <p className="mt-4 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
          {error}
        </p>
      )}

      {/* Create */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-2xl">Új esemény</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="text-fog">Cím</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="text-fog">Leírás</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm">
            <span className="text-fog">Időpont</span>
            <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputCls} />
          </label>
          <label className="flex items-end gap-2 pb-2.5 text-sm">
            <input type="checkbox" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} className="h-4 w-4 accent-felt" />
            <span className="text-fog">Hetente ismétlődik</span>
          </label>
          <label className="block text-sm">
            <span className="text-fog">Nevezési díj (Ft, üres = ingyenes)</span>
            <input type="number" value={fee} onChange={(e) => setFee(e.target.value)} className={inputCls} />
          </label>
          <label className="block text-sm">
            <span className="text-fog">Max létszám (üres = korlátlan)</span>
            <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} className={inputCls} />
          </label>
        </div>
        <button
          onClick={create}
          disabled={creating || !title.trim() || !startsAt}
          className="mt-4 rounded-lg bg-felt px-5 py-2.5 text-sm font-semibold text-felt-ink transition hover:brightness-110 disabled:opacity-40"
        >
          {creating ? "Létrehozás…" : "Létrehozás"}
        </button>
      </section>

      {/* List */}
      {events === null ? (
        <p className="mt-6 text-fog">Betöltés…</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {events.map((e) => (
            <li key={e.id} className="rounded-xl border border-line bg-panel p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {e.title}
                  {e.recurrence === "weekly" && (
                    <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 text-[10px] font-semibold text-fog">
                      HETI
                    </span>
                  )}
                  {!e.is_published && (
                    <span className="ml-2 rounded-full bg-legend px-2 py-0.5 text-[10px] font-semibold text-legend-ink">
                      REJTETT
                    </span>
                  )}
                </p>
                <p className="text-sm text-fog">
                  {e.next_iso ? whenFmt.format(new Date(e.next_iso)) : "lejárt"}
                </p>
              </div>
              <p className="mt-1 text-xs text-fog-dim">
                {e.entry_fee_huf ? formatHuf(e.entry_fee_huf) : "Ingyenes"}
                {" · "}
                {e.capacity != null
                  ? `${e.signups}/${e.capacity} nevező`
                  : `${e.signups} nevező`}
              </p>
              <div className="mt-3 flex items-center gap-3 text-sm">
                <button
                  onClick={() => togglePublish(e)}
                  disabled={busyId === e.id}
                  className="rounded-lg border border-line-strong px-3 py-1.5 text-xs text-fog transition hover:border-fog hover:text-chalk disabled:opacity-40"
                >
                  {e.is_published ? "Elrejtés" : "Közzététel"}
                </button>
                <button
                  onClick={() => remove(e)}
                  disabled={busyId === e.id}
                  className="rounded-lg border border-line-strong px-3 py-1.5 text-xs text-fog transition hover:border-legend hover:text-[#F09595] disabled:opacity-40"
                >
                  Törlés
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
