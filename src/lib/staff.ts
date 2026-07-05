// Server-only: resolve the session user's staff access, or null.
// select("*") keeps this tolerant of the staff_role column not existing
// yet (pre-migration-0009 DBs fall back to admin).
import { createClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/lib/types";

export interface StaffContext {
  userId: string;
  role: StaffRole;
}

export async function requireStaff(): Promise<StaffContext | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_staff) return null;
  return { userId: user.id, role: (profile.staff_role ?? "admin") as StaffRole };
}
