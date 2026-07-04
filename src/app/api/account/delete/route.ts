// GDPR erasure (Art. 17): anonymize the user's orders (kept for the
// accounting trail; invoices live at szamlazz.hu under legal obligation),
// then delete the auth user. Profiles and event signups cascade; orders
// detach via ON DELETE SET NULL (migration 0008).
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const REDACTED = "[törölt fiók]";

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Bejelentkezés szükséges" }, { status: 401 });
  }

  const admin = createAdminClient();

  // strip personal data from order rows before the link is severed
  const { error: anonError } = await admin
    .from("orders")
    .update({
      contact_phone: REDACTED,
      delivery_note: null,
      billing_name: REDACTED,
      billing_address: REDACTED,
    })
    .eq("user_id", user.id);
  if (anonError) {
    return NextResponse.json({ error: "A törlés nem sikerült" }, { status: 500 });
  }
  // delivery_address must stay non-null for delivery orders (check constraint)
  await admin
    .from("orders")
    .update({ delivery_address: REDACTED })
    .eq("user_id", user.id)
    .not("delivery_address", "is", null);

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    return NextResponse.json({ error: "A törlés nem sikerült" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
