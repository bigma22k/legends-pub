// GDPR data portability (Art. 20): everything we store about the user,
// as a downloadable JSON. Runs under the user's own RLS identity.
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: "Bejelentkezés szükséges" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const [{ data: profile }, { data: orders }, { data: signups }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone, default_address, created_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at"),
      supabase.from("event_signups").select("event_id, occurs_on, created_at"),
    ]);

  const payload = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at },
    profile,
    orders,
    event_signups: signups,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="legends-pub-adataim.json"',
    },
  });
}
