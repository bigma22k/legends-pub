"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatHuf } from "@/lib/config";
import { budapestDate } from "@/lib/events";
import type { PubEvent } from "@/lib/types";

export type UpcomingEvent = PubEvent & { next_iso: string };

interface Status {
  loggedIn: boolean;
  counts: Record<string, number>;
  mine: string[];
}

const dayFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  day: "numeric",
});
const monthFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  month: "short",
});
const whenFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
});

export function EventCards({ events }: { events: UpcomingEvent[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/events/signup");
      if (res.ok) setStatus(await res.json());
    } catch { /* section still renders without live counts */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function toggle(e: UpcomingEvent, signedUp: boolean) {
    if (!status) return;
    if (!status.loggedIn) {
      router.push("/login?next=/");
      return;
    }
    setBusy(e.id);
    setError(null);
    try {
      const res = await fetch("/api/events/signup", {
        method: signedUp ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: e.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Ismeretlen hiba");
      }
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {events.map((e) => {
          const next = new Date(e.next_iso);
          const key = `${e.id}:${budapestDate(next)}`;
          const count = status?.counts[key] ?? 0;
          const signedUp = status?.mine.includes(key) ?? false;
          const full = e.capacity != null && count >= e.capacity && !signedUp;
          return (
            <article
              key={e.id}
              className="flex gap-4 rounded-2xl border border-line bg-panel p-5"
            >
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-felt text-felt-ink">
                <span className="display text-2xl leading-none">
                  {dayFmt.format(next)}
                </span>
                <span className="text-xs">{monthFmt.format(next)}</span>
              </div>
              <div className="min-w-0 grow">
                <h3 className="text-xl text-chalk">
                  {e.title}
                  {e.recurrence === "weekly" && (
                    <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 align-[3px] text-[10px] font-semibold tracking-wide text-fog">
                      HETI
                    </span>
                  )}
                </h3>
                <p className="mt-0.5 text-sm text-brass">
                  {e.recurrence === "weekly" ? "minden héten · " : ""}
                  {whenFmt.format(next)}
                </p>
                {e.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-fog">
                    {e.description}
                  </p>
                )}
                <p className="mt-2 text-xs text-fog-dim">
                  {e.entry_fee_huf
                    ? `Nevezési díj: ${formatHuf(e.entry_fee_huf)}`
                    : "Ingyenes"}
                  {e.capacity != null
                    ? ` · ${count}/${e.capacity} nevező`
                    : count > 0
                      ? ` · ${count} nevező`
                      : ""}
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    onClick={() => toggle(e, signedUp)}
                    disabled={busy === e.id || full || !status}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-40 ${
                      signedUp
                        ? "border border-felt text-felt-ink hover:brightness-110"
                        : "bg-felt text-felt-ink hover:brightness-110"
                    }`}
                  >
                    {full
                      ? "Betelt"
                      : signedUp
                        ? "Nevezve ✓ · Lemondás"
                        : "Nevezek"}
                  </button>
                  <a
                    href={`/api/events/${e.id}/ics`}
                    className="text-sm font-semibold text-brass"
                  >
                    Naptárba →
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {error && (
        <p className="mt-3 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
          {error}
        </p>
      )}
    </>
  );
}
