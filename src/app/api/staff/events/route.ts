import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { budapestDate, nextOccurrence } from "@/lib/events";
import { requireStaff } from "@/lib/staff";
import type { PubEvent } from "@/lib/types";

export async function GET() {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const admin = createAdminClient();
  const [{ data: events }, { data: signups }] = await Promise.all([
    admin.from("events").select("*").order("starts_at"),
    admin.from("event_signups").select("event_id, occurs_on"),
  ]);

  // signup count for each event's next occurrence
  const withCounts = ((events ?? []) as PubEvent[]).map((e) => {
    const next = nextOccurrence(e);
    const occursOn = next ? budapestDate(next) : null;
    const count = (signups ?? []).filter(
      (s) => s.event_id === e.id && s.occurs_on === occursOn,
    ).length;
    return { ...e, next_iso: next?.toISOString() ?? null, signups: count };
  });
  return NextResponse.json({ events: withCounts });
}

export async function POST(req: Request) {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const b = (await req.json()) as {
    title?: string;
    description?: string | null;
    starts_at?: string;
    ends_at?: string | null;
    entry_fee_huf?: number | null;
    capacity?: number | null;
    recurrence?: "weekly" | null;
  };
  if (!b.title?.trim() || !b.starts_at || isNaN(Date.parse(b.starts_at))) {
    return NextResponse.json({ error: "Cím és időpont kötelező" }, { status: 400 });
  }

  const { data, error } = await createAdminClient()
    .from("events")
    .insert({
      title: b.title.trim(),
      description: b.description?.trim() || null,
      starts_at: b.starts_at,
      ends_at: b.ends_at ?? null,
      entry_fee_huf: b.entry_fee_huf ?? null,
      capacity: b.capacity ?? null,
      recurrence: b.recurrence === "weekly" ? "weekly" : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    return NextResponse.json({ error: "Sikertelen létrehozás" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: data.id });
}

export async function PATCH(req: Request) {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const b = (await req.json()) as { id?: string; is_published?: boolean };
  if (!b.id || typeof b.is_published !== "boolean") {
    return NextResponse.json({ error: "Hiányzó adat" }, { status: 400 });
  }
  const { error } = await createAdminClient()
    .from("events")
    .update({ is_published: b.is_published })
    .eq("id", b.id);
  if (error) {
    return NextResponse.json({ error: "Sikertelen mentés" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const { id } = (await req.json()) as { id?: string };
  if (!id) {
    return NextResponse.json({ error: "Hiányzó adat" }, { status: 400 });
  }
  const { error } = await createAdminClient().from("events").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: "Sikertelen törlés" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
