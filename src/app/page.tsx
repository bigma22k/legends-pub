import Link from "next/link";
import { Header } from "@/components/Header";
import { HeroSlideshow } from "@/components/HeroSlideshow";
import { EventCards, type UpcomingEvent } from "@/components/EventCards";
import { SITE } from "@/lib/config";
import { budapestDate, nextOccurrence } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import type { PubEvent } from "@/lib/types";

export const revalidate = 300; // events change rarely; ISR every 5 min

const stats = [
  { value: "6", label: "biliárdasztal" },
  { value: "6", label: "darts pálya" },
  { value: "180+", label: "ital a kínálatban" },
  { value: "2", label: "csocsóasztal" },
];

export default async function HomePage() {
  const supabase = await createClient();
  const now = new Date();
  const { data: events } = await supabase
    .from("events")
    .select("*")
    .or(`starts_at.gte.${now.toISOString()},recurrence.not.is.null`);

  const upcoming: UpcomingEvent[] = ((events ?? []) as PubEvent[])
    .map((e) => ({ e, next: nextOccurrence(e, now) }))
    .filter((x): x is { e: PubEvent; next: Date } => x.next !== null)
    .sort((a, b) => a.next.getTime() - b.next.getTime())
    .slice(0, 4)
    .map(({ e, next }) => ({ ...e, next_iso: next.toISOString() }));

  const todayEvent = upcoming.find(
    (e) => budapestDate(new Date(e.next_iso)) === budapestDate(now),
  );

  return (
    <>
      <Header />
      <main>
        {/* Hero with photo slideshow */}
        <section className="mx-auto max-w-5xl px-5 pt-6 sm:pt-10">
          <div className="relative overflow-hidden rounded-3xl border border-line">
            <HeroSlideshow />
            <div className="relative px-6 py-12 sm:px-12 sm:py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-legend bg-legend-bg px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#F09595]">
            <span className="h-1.5 w-1.5 rounded-full bg-legend" />
            {todayEvent
              ? `MA ESTE · ${todayEvent.title.toUpperCase()}`
              : "MA ESTE · MECCSEK A KIVETÍTŐN"}
          </span>
          <h1 className="mt-5 text-6xl leading-[0.95] sm:text-8xl">
            Sör. Biliárd.
            <br />
            <span className="text-brass">Meccsek.</span>
          </h1>
          <p className="mt-5 max-w-md text-fog leading-relaxed">
            {stats[0].value} biliárdasztal, {stats[1].value} darts pálya, 180+
            ital és minden sportcsatorna — {SITE.city} szívében.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/menu"
              className="rounded-xl bg-brass px-7 py-3.5 text-center font-semibold text-brass-ink transition hover:bg-brass-hover"
            >
              Rendelj online
            </Link>
            <a
              href={`tel:${SITE.phone.replace(/\s/g, "")}`}
              className="rounded-xl border border-line-strong px-7 py-3.5 text-center font-medium transition hover:border-fog"
            >
              Asztalfoglalás: {SITE.phone}
            </a>
            </div>
            </div>
          </div>
        </section>

        {/* Events */}
        {upcoming.length > 0 && (
          <section id="esemenyek" className="mx-auto max-w-5xl scroll-mt-20 px-5 pt-14">
            <div className="flex items-baseline justify-between">
              <h2 className="text-4xl">Események</h2>
              <a
                href={`tel:${SITE.phone.replace(/\s/g, "")}`}
                className="text-sm font-semibold text-brass"
              >
                Nevezés / asztalfoglalás →
              </a>
            </div>
            <EventCards events={upcoming} />
          </section>
        )}

        {/* Stats strip */}
        <section className="mt-14 border-y border-line">
          <div className="mx-auto grid max-w-5xl grid-cols-2 sm:grid-cols-4">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className={`px-5 py-6 text-center ${i > 0 ? "sm:border-l sm:border-line" : ""}`}
              >
                <p className="display text-4xl text-brass">{s.value}</p>
                <p className="mt-1 text-sm text-fog">{s.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Info */}
        <section className="mx-auto max-w-5xl px-5 py-14">
          <div className="grid gap-8 sm:grid-cols-3">
            <div>
              <h2 className="text-2xl text-chalk">Nyitvatartás</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-fog">
                <li className="flex justify-between"><span>Kedd–csütörtök</span><span>14:00–24:00</span></li>
                <li className="flex justify-between"><span>Péntek–szombat</span><span>14:00–02:00</span></li>
                <li className="flex justify-between"><span>Vasárnap–hétfő</span><span>14:00–22:00</span></li>
              </ul>
            </div>
            <div>
              <h2 className="text-2xl text-chalk">Elérhetőség</h2>
              <p className="mt-3 text-sm leading-relaxed text-fog">
                {SITE.address}
                <br />
                {SITE.phone}
              </p>
            </div>
            <div>
              <h2 className="text-2xl text-chalk">Rendelés</h2>
              <p className="mt-3 text-sm leading-relaxed text-fog">
                Elvitelre vagy házhozszállítással — fizess online, mi szólunk,
                amikor kész.
              </p>
              <Link href="/menu" className="mt-3 inline-block text-sm font-semibold text-brass">
                Étlap és italok →
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-8 text-sm text-fog-dim sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}, {SITE.city}</p>
          <p>
            <Link href="/adatvedelem" className="transition hover:text-fog">
              Adatkezelési tájékoztató
            </Link>
            {" · "}
            {SITE.address}
          </p>
        </div>
      </footer>
    </>
  );
}
