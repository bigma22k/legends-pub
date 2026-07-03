import type { PubEvent } from "./types";

const WEEK_MS = 7 * 24 * 3600 * 1000;

/**
 * Next occurrence of an event at or after `from`, or null if it's over.
 * Weekly events advance in 7-day steps from starts_at. (Occurrences that
 * cross a DST switch shift by an hour in UTC — acceptable for pub events.)
 */
export function nextOccurrence(e: PubEvent, from = new Date()): Date | null {
  const start = new Date(e.starts_at);
  if (start >= from) return start;
  if (e.recurrence !== "weekly") return null;
  const steps = Math.ceil((from.getTime() - start.getTime()) / WEEK_MS);
  return new Date(start.getTime() + steps * WEEK_MS);
}

/** Calendar date (YYYY-MM-DD) of a moment in the pub's timezone. */
export function budapestDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Budapest",
  }).format(d);
}
