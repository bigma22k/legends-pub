import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/staff";

export async function GET() {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const admin = createAdminClient();
  const [{ data: categories }, { data: items }] = await Promise.all([
    admin.from("categories").select("*").order("sort_order"),
    admin.from("menu_items").select("*").order("sort_order"),
  ]);
  return NextResponse.json({ categories: categories ?? [], items: items ?? [] });
}

export async function PATCH(req: Request) {
  if (["admin", "konyha"].includes((await requireStaff())?.role ?? "") === false) {
    return NextResponse.json({ error: "Nincs jogosultság" }, { status: 403 });
  }
  const body = (await req.json()) as {
    id?: string;
    price_huf?: number;
    is_available?: boolean;
    is_promo?: boolean;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Hiányzó tétel" }, { status: 400 });
  }

  const patch: Record<string, number | boolean> = {};
  if (body.price_huf !== undefined) {
    if (!Number.isInteger(body.price_huf) || body.price_huf <= 0) {
      return NextResponse.json({ error: "Érvénytelen ár" }, { status: 400 });
    }
    patch.price_huf = body.price_huf;
  }
  if (typeof body.is_available === "boolean") patch.is_available = body.is_available;
  if (typeof body.is_promo === "boolean") patch.is_promo = body.is_promo;
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nincs módosítás" }, { status: 400 });
  }

  const { error } = await createAdminClient()
    .from("menu_items")
    .update(patch)
    .eq("id", body.id);
  if (error) {
    return NextResponse.json({ error: "Sikertelen mentés" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
