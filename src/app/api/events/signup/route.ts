import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { budapestDate, nextOccurrence } from "@/lib/events";
import type { PubEvent } from "@/lib/types";

// Key = `${event_id}:${occurs_on}` — one entry per occurrence.

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: countRows } = await supabase.rpc("event_signup_counts");
  const counts: Record<string, number> = {};
  for (const r of countRows ?? []) {
    counts[`${r.event_id}:${r.occurs_on}`] = r.signups;
  }

  let mine: string[] = [];
  if (user) {
    const { data: rows } = await supabase
      .from("event_signups")
      .select("event_id, occurs_on")
      .gte("occurs_on", budapestDate(new Date()));
    mine = (rows ?? []).map((r) => `${r.event_id}:${r.occurs_on}`);
  }

  return NextResponse.json({ loggedIn: !!user, counts, mine });
}

async function loadNextOccurrence(
  supabase: Awaited<ReturnType<typeof createClient>>,
  eventId: string,
) {
  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return null;
  const next = nextOccurrence(event as PubEvent);
  return next ? { event: event as PubEvent, occursOn: budapestDate(next) } : null;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Bejelentkezés szükséges" }, { status: 401 });
  }

  const { event_id } = (await req.json()) as { event_id?: string };
  const occ = event_id ? await loadNextOccurrence(supabase, event_id) : null;
  if (!occ) {
    return NextResponse.json({ error: "Az esemény már nem elérhető" }, { status: 404 });
  }

  const { error } = await supabase.from("event_signups").insert({
    event_id,
    user_id: user.id,
    occurs_on: occ.occursOn,
  });
  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Már neveztél erre az eseményre" }, { status: 409 });
    }
    if (error.message.includes("EVENT_FULL")) {
      return NextResponse.json({ error: "Ez az esemény betelt" }, { status: 409 });
    }
    return NextResponse.json({ error: "Sikertelen nevezés" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, occurs_on: occ.occursOn });
}

export async function DELETE(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Bejelentkezés szükséges" }, { status: 401 });
  }

  const { event_id } = (await req.json()) as { event_id?: string };
  const occ = event_id ? await loadNextOccurrence(supabase, event_id) : null;
  if (!occ) {
    return NextResponse.json({ error: "Az esemény már nem elérhető" }, { status: 404 });
  }

  await supabase
    .from("event_signups")
    .delete()
    .eq("event_id", event_id)
    .eq("user_id", user.id)
    .eq("occurs_on", occ.occursOn);
  return NextResponse.json({ ok: true });
}
