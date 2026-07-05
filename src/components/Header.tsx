"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { useCart } from "@/lib/cart";
import { createClient } from "@/lib/supabase/client";

export function Header() {
  const { count } = useCart();
  const router = useRouter();
  // undefined = still checking; avoids a "Belépés" flash for logged-in users
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [isStaff, setIsStaff] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setIsStaff(false);
      return;
    }
    createClient()
      .from("profiles")
      .select("is_staff")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setIsStaff(!!data?.is_staff));
  }, [user]);

  async function signOut() {
    await createClient().auth.signOut();
    setMenuOpen(false);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-charcoal/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="h-6 w-2 rounded-sm bg-legend" aria-hidden />
          <span className="display text-2xl tracking-wider">
            LEGENDS <span className="text-brass">PUB</span>
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/menu" className="text-fog transition hover:text-chalk">
            Étlap
          </Link>
          <Link
            href="/#esemenyek"
            className="hidden text-fog transition hover:text-chalk sm:block"
          >
            Események
          </Link>
          {user === null && (
            <Link href="/login" className="text-fog transition hover:text-chalk">
              Belépés
            </Link>
          )}
          {isStaff && (
            <Link
              href="/staff"
              aria-label="Pult / Konyha"
              title="Pult / Konyha"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-felt text-felt-ink transition hover:brightness-110"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4.5 w-4.5"
                aria-hidden
              >
                <path d="M3 5h18l-1.5 6.5a2 2 0 0 1-2 1.5H6.5a2 2 0 0 1-2-1.5L3 5Z" />
                <path d="M5 13v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" />
                <path d="M9 5V3M12 5V2M15 5V3" />
              </svg>
            </Link>
          )}
          {user && (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Fiók menü"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-felt font-semibold text-felt-ink transition hover:brightness-110"
              >
                {(user.email ?? "?").charAt(0).toUpperCase()}
              </button>
              {menuOpen && (
                <>
                  <button
                    aria-hidden
                    tabIndex={-1}
                    onClick={() => setMenuOpen(false)}
                    className="fixed inset-0 cursor-default"
                  />
                  <div className="absolute right-0 top-11 w-60 rounded-xl border border-line bg-panel p-3 shadow-lg">
                    <p className="text-xs text-fog-dim">Bejelentkezve mint</p>
                    <p className="truncate text-sm text-chalk">{user.email}</p>
                    <div className="mt-3 space-y-1.5">
                      <Link
                        href="/account"
                        onClick={() => setMenuOpen(false)}
                        className="block rounded-lg border border-line-strong px-3 py-2 text-sm text-fog transition hover:border-fog hover:text-chalk"
                      >
                        Fiókom
                      </Link>
                      <button
                        onClick={signOut}
                        className="w-full rounded-lg border border-line-strong px-3 py-2 text-left text-sm text-fog transition hover:border-fog hover:text-chalk"
                      >
                        Kilépés
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          <Link
            href="/checkout"
            className="relative rounded-lg border border-line-strong px-3.5 py-2 font-medium transition hover:border-fog"
          >
            Kosár
            {count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-legend px-1 text-[11px] font-semibold text-legend-ink">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
