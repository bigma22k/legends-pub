"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Header } from "@/components/Header";
import { lineKey, useCart } from "@/lib/cart";
import { ORDER_STATUS_LABEL, formatHuf } from "@/lib/config";
import { budapestDate } from "@/lib/events";
import { createClient } from "@/lib/supabase/client";
import type { MenuItem, OrderStatus } from "@/lib/types";

interface OrderItemRow {
  id: string;
  menu_item_id: string;
  name_snapshot: string;
  unit_price_huf: number;
  quantity: number;
  addon_menu_item_ids: string[] | null;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  total_huf: number;
  created_at: string;
  order_items: OrderItemRow[];
}

interface SignupRow {
  id: string;
  occurs_on: string;
  events: { title: string } | null;
}

const orderDate = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  dateStyle: "short",
  timeStyle: "short",
});
const signupDate = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  month: "long",
  day: "numeric",
  weekday: "long",
});

const inputCls =
  "mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass";

export default function AccountPage() {
  const router = useRouter();
  const { add, setQuantity } = useCart();
  const [user, setUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [signups, setSignups] = useState<SignupRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.replace("/login?next=/account");
        return;
      }
      setUser(data.user);
      const [{ data: profile }, { data: orderRows }, { data: signupRows }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("full_name, phone, default_address")
            .eq("id", data.user.id)
            .maybeSingle(),
          supabase
            .from("orders")
            .select("id, status, total_huf, created_at, order_items(*)")
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("event_signups")
            .select("id, occurs_on, events(title)")
            .gte("occurs_on", budapestDate(new Date()))
            .order("occurs_on"),
        ]);
      setFullName(profile?.full_name ?? "");
      setPhone(profile?.phone ?? "");
      setAddress(profile?.default_address ?? "");
      setOrders((orderRows ?? []) as OrderRow[]);
      setSignups((signupRows ?? []) as unknown as SignupRow[]);
    });
  }, [router]);

  async function saveProfile() {
    if (!user) return;
    setSaving(true);
    await createClient()
      .from("profiles")
      .update({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        default_address: address.trim() || null,
      })
      .eq("id", user.id);
    setSaving(false);
    setSavedAt(Date.now());
  }

  async function reorder(order: OrderRow) {
    setNotice(null);
    const ids = [
      ...new Set(
        order.order_items.flatMap((li) => [
          li.menu_item_id,
          ...(li.addon_menu_item_ids ?? []),
        ]),
      ),
    ];
    const { data } = await createClient()
      .from("menu_items")
      .select("*")
      .in("id", ids)
      .eq("is_available", true);
    const byId = new Map(((data ?? []) as MenuItem[]).map((m) => [m.id, m]));

    let added = 0;
    let skipped = 0;
    for (const li of order.order_items) {
      const base = byId.get(li.menu_item_id);
      if (!base) { skipped++; continue; }
      const addons = (li.addon_menu_item_ids ?? [])
        .map((id) => byId.get(id))
        .filter((a): a is MenuItem => !!a);
      add(base, addons);
      setQuantity(lineKey(base, addons), li.quantity);
      added++;
    }
    if (added === 0) {
      setNotice("Ennek a rendelésnek a tételei már nem elérhetők az étlapon.");
      return;
    }
    if (skipped > 0) {
      setNotice(`${skipped} tétel már nem elérhető, a többit a kosárba tettük.`);
    }
    router.push("/checkout");
  }

  async function cancelSignup(id: string) {
    await createClient().from("event_signups").delete().eq("id", id);
    setSignups((prev) => prev.filter((s) => s.id !== id));
  }

  async function deleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setDeleteError(data?.error ?? "A törlés nem sikerült");
        return;
      }
      await createClient().auth.signOut();
      window.location.href = "/";
    } finally {
      setDeleting(false);
    }
  }

  if (!user) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 pt-14 text-fog">Betöltés…</main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-5 pb-24 pt-8">
        <h1 className="text-4xl">Fiókom</h1>
        <p className="mt-1 text-sm text-fog-dim">{user.email}</p>

        {/* Profile */}
        <section className="mt-8">
          <h2 className="text-2xl">Adataim</h2>
          <p className="mt-1 text-xs text-fog-dim">
            Rendeléskor ezekkel töltjük ki előre az űrlapot.
          </p>
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="text-fog">Név</span>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-sm">
              <span className="text-fog">Telefonszám</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+36 30 123 4567" className={inputCls} />
            </label>
            <label className="block text-sm">
              <span className="text-fog">Szállítási cím</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Zalaegerszeg, Példa utca 12." className={inputCls} />
            </label>
          </div>
          <button
            onClick={saveProfile}
            disabled={saving}
            className="mt-4 rounded-lg bg-brass px-5 py-2.5 text-sm font-semibold text-brass-ink transition hover:bg-brass-hover disabled:opacity-40"
          >
            {saving ? "Mentés…" : savedAt ? "Mentve ✓" : "Mentés"}
          </button>
        </section>

        {/* Event signups */}
        <section className="mt-10">
          <h2 className="text-2xl">Nevezéseim</h2>
          {signups.length === 0 ? (
            <p className="mt-3 text-sm text-fog">
              Nincs közelgő nevezésed.{" "}
              <Link href="/#esemenyek" className="font-semibold text-brass">
                Események →
              </Link>
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {signups.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-medium">{s.events?.title ?? "Esemény"}</p>
                    <p className="text-xs text-fog-dim">
                      {signupDate.format(new Date(`${s.occurs_on}T12:00:00`))}
                    </p>
                  </div>
                  <button
                    onClick={() => cancelSignup(s.id)}
                    className="rounded-lg border border-line-strong px-3 py-1.5 text-xs text-fog transition hover:border-fog hover:text-chalk"
                  >
                    Lemondás
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Orders */}
        <section className="mt-10">
          <h2 className="text-2xl">Rendeléseim</h2>
          {notice && (
            <p className="mt-3 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-fog">
              {notice}
            </p>
          )}
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-fog">
              Még nem rendeltél.{" "}
              <Link href="/menu" className="font-semibold text-brass">
                Étlap →
              </Link>
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {orders.map((o) => (
                <li key={o.id} className="rounded-xl border border-line bg-panel p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm text-fog">
                      {orderDate.format(new Date(o.created_at))}
                    </p>
                    <p className="text-sm font-semibold text-brass">
                      {formatHuf(o.total_huf)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-fog-dim">
                    {ORDER_STATUS_LABEL[o.status]}
                  </p>
                  <p className="mt-1.5 truncate text-sm text-fog">
                    {o.order_items
                      .map((li) => `${li.quantity} × ${li.name_snapshot}`)
                      .join(", ")}
                  </p>
                  <div className="mt-3 flex items-center gap-4 text-sm font-semibold">
                    <button onClick={() => reorder(o)} className="text-brass">
                      Rendeld újra
                    </button>
                    <Link href={`/orders/${o.id}`} className="text-fog transition hover:text-chalk">
                      Részletek →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* GDPR */}
        <section className="mt-10">
          <h2 className="text-2xl">Adatkezelés</h2>
          <p className="mt-1 text-xs text-fog-dim">
            Részletek az{" "}
            <Link href="/adatvedelem" className="text-brass">
              adatkezelési tájékoztatóban
            </Link>
            .
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="/api/account/export"
              className="rounded-lg border border-line-strong px-4 py-2.5 text-sm text-fog transition hover:border-fog hover:text-chalk"
            >
              Adataim letöltése (JSON)
            </a>
            {!confirmingDelete && (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="rounded-lg border border-line-strong px-4 py-2.5 text-sm text-fog transition hover:border-legend hover:text-[#F09595]"
              >
                Fiók törlése
              </button>
            )}
          </div>
          {confirmingDelete && (
            <div className="mt-4 rounded-xl border border-legend bg-legend-bg p-4">
              <p className="text-sm text-[#F09595]">
                A fiókod végleg törlődik: a profilod, a nevezéseid, és a
                rendeléseidből minden személyes adat. Ez nem visszavonható.
              </p>
              {deleteError && (
                <p className="mt-2 text-sm text-[#F09595]">{deleteError}</p>
              )}
              <div className="mt-3 flex items-center gap-3">
                <button
                  onClick={deleteAccount}
                  disabled={deleting}
                  className="rounded-lg bg-legend px-4 py-2.5 text-sm font-semibold text-legend-ink transition hover:brightness-110 disabled:opacity-40"
                >
                  {deleting ? "Törlés…" : "Végleges törlés"}
                </button>
                <button
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                  className="text-sm text-fog underline hover:text-chalk"
                >
                  Mégse
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
