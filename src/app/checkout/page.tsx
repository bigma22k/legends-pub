"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { lineKey, linePrice, useCart } from "@/lib/cart";
import { ORDERING, formatHuf } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";

export default function CheckoutPage() {
  const {
    lines, fulfillment, setFulfillment, setQuantity,
    subtotal, fee, total, count,
  } = useCart();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      setLoggedIn(!!data.user);
      if (!data.user) return;
      // prefill contact details from the profile, without overwriting input
      const { data: profile } = await supabase
        .from("profiles")
        .select("phone, default_address")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profile?.phone) setPhone((prev) => prev || profile.phone);
      if (profile?.default_address) {
        setAddress((prev) => prev || profile.default_address);
      }
    });
  }, []);

  const belowMinimum =
    fulfillment === "delivery" && subtotal < ORDERING.minDeliveryOrderHuf;

  const canSubmit =
    count > 0 &&
    phone.trim().length >= 6 &&
    !belowMinimum &&
    (fulfillment === "pickup" || address.trim().length >= 8) &&
    !submitting;

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: lines.map((l) => ({
            id: l.item.id,
            quantity: l.quantity,
            addons: l.addons.map((a) => a.id),
          })),
          fulfillment,
          phone: phone.trim(),
          address: fulfillment === "delivery" ? address.trim() : null,
          note: note.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sikertelen rendelés");
      window.location.href = data.url; // Stripe Checkout
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ismeretlen hiba");
      setSubmitting(false);
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-5 pb-24 pt-8">
        <h1 className="text-4xl">Kosár</h1>

        {count === 0 ? (
          <p className="mt-6 text-fog">
            A kosarad üres.{" "}
            <Link href="/menu" className="font-semibold text-brass">
              Vissza az étlaphoz →
            </Link>
          </p>
        ) : (
          <>
            {/* Fulfillment toggle */}
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl border border-line p-1.5">
              {(["pickup", "delivery"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFulfillment(f)}
                  className={`rounded-lg py-3 text-sm font-medium transition ${
                    fulfillment === f
                      ? "bg-felt text-felt-ink"
                      : "text-fog hover:text-chalk"
                  }`}
                >
                  {f === "pickup" ? "Elvitel a pubból" : "Házhozszállítás"}
                </button>
              ))}
            </div>
            {fulfillment === "delivery" && (
              <p className="mt-2 text-xs text-fog-dim">
                Szállítási díj {formatHuf(ORDERING.deliveryFeeHuf)} ·{" "}
                {formatHuf(ORDERING.freeDeliveryOverHuf)} felett ingyenes ·
                minimum rendelés {formatHuf(ORDERING.minDeliveryOrderHuf)}
              </p>
            )}

            {/* Lines */}
            <ul className="mt-6 divide-y divide-line">
              {lines.map((l) => {
                const key = lineKey(l.item, l.addons);
                return (
                  <li key={key} className="flex items-center justify-between gap-3 py-3.5">
                    <div>
                      <p className="text-sm font-medium">{l.item.name}</p>
                      {l.addons.map((a) => (
                        <p key={a.id} className="text-xs text-fog">
                          + {a.name} ({formatHuf(a.price_huf)})
                        </p>
                      ))}
                      <p className="text-xs text-fog-dim">
                        {formatHuf(linePrice(l))} / db
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 rounded-lg border border-line-strong px-1">
                        <button
                          onClick={() => setQuantity(key, l.quantity - 1)}
                          aria-label="kevesebb"
                          className="h-8 w-7 text-brass"
                        >
                          −
                        </button>
                        <span className="min-w-4 text-center text-sm">{l.quantity}</span>
                        <button
                          onClick={() => setQuantity(key, l.quantity + 1)}
                          aria-label="több"
                          className="h-8 w-7 text-brass"
                        >
                          +
                        </button>
                      </div>
                      <span className="min-w-20 text-right text-sm font-semibold text-brass">
                        {formatHuf(linePrice(l) * l.quantity)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Totals */}
            <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
              <p className="flex justify-between text-fog">
                <span>Részösszeg</span><span>{formatHuf(subtotal)}</span>
              </p>
              {fulfillment === "delivery" && (
                <p className="flex justify-between text-fog">
                  <span>Szállítás</span>
                  <span>{fee === 0 ? "ingyenes" : formatHuf(fee)}</span>
                </p>
              )}
              <p className="flex justify-between text-base font-semibold">
                <span>Összesen</span>
                <span className="text-brass">{formatHuf(total)}</span>
              </p>
            </div>
            {belowMinimum && (
              <p className="mt-3 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
                Házhozszállításhoz még {formatHuf(ORDERING.minDeliveryOrderHuf - subtotal)}{" "}
                hiányzik a minimum rendeléshez.
              </p>
            )}

            {/* Contact + delivery details */}
            <div className="mt-6 space-y-3">
              <label className="block text-sm">
                <span className="text-fog">Telefonszám</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+36 30 123 4567"
                  className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
                />
              </label>
              {fulfillment === "delivery" && (
                <label className="block text-sm">
                  <span className="text-fog">Szállítási cím</span>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Zalaegerszeg, Példa utca 12."
                    className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
                  />
                </label>
              )}
              <label className="block text-sm">
                <span className="text-fog">Megjegyzés (opcionális)</span>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="pl. kapucsengő nem működik"
                  className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
                />
              </label>
            </div>

            {error && (
              <p className="mt-4 rounded-lg border border-legend bg-legend-bg px-3 py-2 text-sm text-[#F09595]">
                {error}
              </p>
            )}

            {loggedIn === false ? (
              <button
                onClick={() => router.push("/login?next=/checkout")}
                className="mt-6 w-full rounded-xl bg-brass py-4 font-semibold text-brass-ink transition hover:bg-brass-hover"
              >
                Belépés a rendeléshez
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={!canSubmit}
                className="mt-6 w-full rounded-xl bg-brass py-4 font-semibold text-brass-ink transition hover:bg-brass-hover disabled:opacity-40"
              >
                {submitting ? "Átirányítás a fizetéshez…" : `Fizetés · ${formatHuf(total)}`}
              </button>
            )}
          </>
        )}
      </main>
    </>
  );
}
