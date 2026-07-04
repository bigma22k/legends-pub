"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = createClient();

  async function sendOtp() {
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) setError(error.message);
    else setSent(true);
  }

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
  }

  return (
    <main className="mx-auto max-w-sm px-5 pt-14">
      <h1 className="text-4xl">Belépés</h1>
      <p className="mt-2 text-sm text-fog">
        Rendeléshez lépj be — jelszó nélkül, e-mailben kapott linkkel.
      </p>

      {sent ? (
        <p className="mt-8 rounded-xl border border-felt bg-felt/15 px-4 py-3 text-sm">
          Elküldtük a belépési linket a(z) <strong>{email}</strong> címre.
          Nézd meg a postafiókod.
        </p>
      ) : (
        <>
          <label className="mt-8 block text-sm">
            <span className="text-fog">E-mail cím</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="neved@example.com"
              className="mt-1 w-full rounded-lg border border-line-strong bg-panel px-3.5 py-3 outline-none transition focus:border-brass"
            />
          </label>
          {error && <p className="mt-3 text-sm text-[#F09595]">{error}</p>}
          <button
            onClick={sendOtp}
            disabled={!email.includes("@")}
            className="mt-4 w-full rounded-xl bg-brass py-3.5 font-semibold text-brass-ink transition hover:bg-brass-hover disabled:opacity-40"
          >
            Belépési link küldése
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-fog-dim">
            <span className="h-px flex-1 bg-line" />vagy<span className="h-px flex-1 bg-line" />
          </div>
          <button
            onClick={signInWithGoogle}
            className="w-full rounded-xl border border-line-strong py-3.5 font-medium transition hover:border-fog"
          >
            Folytatás Google-fiókkal
          </button>
          <p className="mt-5 text-center text-xs text-fog-dim">
            A belépéssel elfogadod az{" "}
            <a href="/adatvedelem" className="underline hover:text-fog">
              adatkezelési tájékoztatóban
            </a>{" "}
            foglaltakat.
          </p>
        </>
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <>
      <Header />
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
