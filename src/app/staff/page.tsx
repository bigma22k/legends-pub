"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { OrderBoard } from "@/components/staff/OrderBoard";
import { MenuAdmin } from "@/components/staff/MenuAdmin";
import { EventAdmin } from "@/components/staff/EventAdmin";
import type { StaffRole } from "@/lib/types";

type Tab = "rendelesek" | "etlap" | "esemenyek";

const TABS: { id: Tab; label: string }[] = [
  { id: "rendelesek", label: "Rendelések" },
  { id: "etlap", label: "Étlap" },
  { id: "esemenyek", label: "Események" },
];

export default function StaffPage() {
  const [gate, setGate] = useState<"checking" | "forbidden" | StaffRole>(
    "checking",
  );
  const [tab, setTab] = useState<Tab>("rendelesek");

  useEffect(() => {
    fetch("/api/staff/orders").then(async (res) => {
      if (!res.ok) {
        setGate("forbidden");
        return;
      }
      const data = await res.json();
      setGate((data.role as StaffRole) ?? "admin");
    });
  }, []);

  if (gate === "forbidden") {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 pt-14">
          <h1 className="text-4xl">Pult</h1>
          <p className="mt-3 text-fog">
            Ehhez az oldalhoz személyzeti jogosultság kell. Kérj hozzáférést a
            tulajdonostól.
          </p>
        </main>
      </>
    );
  }

  const role = gate === "checking" ? null : gate;

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-8">
        <h1 className="text-4xl">
          {role === "futar" ? "Futár" : role === "konyha" ? "Konyha" : "Pult"}
        </h1>

        {(role === "admin" || role === "konyha") && (
          <div className="mt-5 flex gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  tab === t.id
                    ? "bg-felt font-medium text-felt-ink"
                    : "border border-line-strong text-fog hover:text-chalk"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {role === null ? (
          <p className="mt-6 text-fog">Betöltés…</p>
        ) : role === "futar" || tab === "rendelesek" ? (
          <OrderBoard role={role} />
        ) : tab === "etlap" ? (
          <MenuAdmin />
        ) : (
          <EventAdmin />
        )}
      </main>
    </>
  );
}
