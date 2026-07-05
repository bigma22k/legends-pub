"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { lineKey, linePrice, useCart } from "@/lib/cart";
import { DELIVERY_ZONE, ORDERING, formatHuf, isInDeliveryZone } from "@/lib/config";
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
  const [payment, setPayment] = useState<"stripe" | "simplepay">("stripe");
  const [billingName, setBillingName] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const simplePayEnabled =
    process.env.NEXT_PUBLIC_SIMPLEPAY_ENABLED === "true";
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<{
    pickupMinutes: number;
    deliveryMinutes: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/estimate")
      .then((r) => r.json())
      .then(setEstimate)
      .catch(() => {});
  }, []);

  useEffect(() => {
    // coming back from an unsuccessful SimplePay payment
    const sp = new URLSearchParams(location.search).get("simplepay");
    if (sp) {
      setError(
        sp === "cancel"
          ? "A fizetést megszakítottad — a kosarad megvan, próbáld újra."
          : "A SimplePay fizetés nem sikerült. Próbáld újra, vagy válassz másik fizetési módot.",
      );
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      setLoggedIn(!!data.user);
      if (!data.user) return;
      // prefill contact details from the profile, without overwriting input
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone, default_address")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profile?.phone) setPhone((prev) => prev || profile.phone);
      if (profile?.default_address) {
        setAddress((prev) => prev || profile.default_address);
        setBillingAddress((prev) => prev || profile.default_address);
      }
      if (profile?.full_name) {
        setBillingName((prev) => prev || profile.full_name);
      }
    });
  }, []);

  const belowMinimum =
    fulfillment === "delivery" && subtotal < ORDERING.minDeliveryOrderHuf;

  const outOfZone =
    fulfillment === "delivery" &&
    address.trim().length >= 8 &&
    !isInDeliveryZone(address);

  const canSubmit =
    count > 0 &&
    phone.trim().length >= 6 &&
    !belowMinimum &&
    (fulfillment === "pickup" || (address.trim().length >= 8 && !outOfZone)) &&
    billingName.trim().length >= 3 &&
    billingAddress.trim().length >= 8 &&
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
          payment,
          billing_name: billingName.trim(),
          billing_address: billingAddress.trim(),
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
                Csak {DELIVERY_ZONE.city} területén · szállítási díj{" "}
                {formatHuf(ORDERING.deliveryFeeHuf)} ·{" "}
                {formatHuf(ORDERING.freeDeliveryOverHuf)} felett ingyenes ·
                minimum rendelés {formatHuf(ORDERING.minDeliveryOrderHuf)}
              </p>
            )}
            {estimate && (
              <p className="mt-2 text-sm text-brass">
                Becsült {fulfillment === "pickup" ? "elkészülési" : "kiszállítási"}{" "}
                idő: kb.{" "}
                {fulfillment === "pickup"
                  ? `${estimate.pickupMinutes}–${estimate.pickupMinutes + 10}`
                  : `${estimate.deliveryMinutes}–${estimate.deliveryMinutes + 10}`}{" "}
                perc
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
                  {outOfZone && (
                    <span className="mt-1.5 block text-xs text-[#F09595]">
                      Sajnos csak {DELIVERY_ZONE.city} területére szállítunk —
                      a címben szerepeljen a város neve vagy a{" "}
                      {DELIVERY_ZONE.zips[0]}-s irányítószám.
                    </span>
                  )}
                </label>
              )}
              <p className="pt-2 text-sm text-fog">
                Számlázási adatok{" "}
                <span className="text-xs text-fog-dim">
                  (a számlát e-mailben küldjük)
                </span>
              </p>
              <label className="block text-sm">
                <span className="text-fog">Számlázási név</span>
                <input
                  value={billingName}
                  onChange={(e) => setBillingName(e.target.value)}
                  placeholder="Kovács Anna"
                  className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
                />
              </label>
              <label className="block text-sm">
                <span className="text-fog">Számlázási cím</span>
                <input
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  placeholder="8900 Zalaegerszeg, Példa utca 12."
                  className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
                />
              </label>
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

            {/* Payment method */}
            {simplePayEnabled && (
              <div className="mt-6">
                <p className="text-sm text-fog">Fizetési mód</p>
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-line p-1.5">
                  {(
                    [
                      ["stripe", "Bankkártya (Stripe)"],
                      ["simplepay", "SimplePay (OTP)"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setPayment(id)}
                      className={`rounded-lg py-3 text-sm font-medium transition ${
                        payment === id
                          ? "bg-felt text-felt-ink"
                          : "text-fog hover:text-chalk"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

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
