import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/config";
import { nextOccurrence } from "@/lib/events";
import type { PubEvent } from "@/lib/types";

const icsDate = (d: Date) =>
  d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const esc = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  const event = data as PubEvent | null;
  const next = event && nextOccurrence(event);
  if (!event || !next) {
    return new Response("Not found", { status: 404 });
  }

  const durationMs = event.ends_at
    ? new Date(event.ends_at).getTime() - new Date(event.starts_at).getTime()
    : 2 * 3600 * 1000;
  const end = new Date(next.getTime() + durationMs);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Legends Pub//Events//HU",
    "BEGIN:VEVENT",
    `UID:${event.id}@legendspub`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(next)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${esc(event.description)}`] : []),
    `LOCATION:${esc(`${SITE.name}, ${SITE.address}`)}`,
    ...(event.recurrence === "weekly" ? ["RRULE:FREQ=WEEKLY"] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="legends-pub-esemeny.ics"`,
    },
  });
}
