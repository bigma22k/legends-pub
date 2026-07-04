// Draft privacy policy — have a lawyer review it and fill in the
// [KITÖLTENDŐ] company details before launch.
import Link from "next/link";
import { Header } from "@/components/Header";
import { SITE } from "@/lib/config";

export const metadata = { title: "Adatkezelési tájékoztató — Legends Pub" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-2xl text-chalk">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-fog">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-5 pb-24 pt-8">
        <h1 className="text-4xl">Adatkezelési tájékoztató</h1>
        <p className="mt-2 text-sm text-fog-dim">
          Hatályos: 2026. július 4-től · a legendspub online rendelési
          oldalára vonatkozóan
        </p>

        <Section title="1. Az adatkezelő">
          <p>
            [KITÖLTENDŐ: cégnév], székhely: [KITÖLTENDŐ], adószám:
            [KITÖLTENDŐ], e-mail: [KITÖLTENDŐ] („Legends Pub”, {SITE.address}).
          </p>
        </Section>

        <Section title="2. Milyen adatokat kezelünk és miért">
          <p>
            <strong className="text-chalk">Fiókadatok</strong> (e-mail cím,
            név, telefonszám, mentett cím): a belépéshez és a rendelések
            kényelmes leadásához. Jogalap: szerződés teljesítése (GDPR 6. cikk
            (1) b)).
          </p>
          <p>
            <strong className="text-chalk">Rendelési adatok</strong> (tételek,
            összegek, szállítási cím, telefonszám, megjegyzés): a rendelés
            teljesítéséhez. Jogalap: szerződés teljesítése.
          </p>
          <p>
            <strong className="text-chalk">Számlázási adatok</strong> (név,
            cím): a számla kiállításához. Jogalap: jogi kötelezettség (GDPR 6.
            cikk (1) c); Áfa tv., Számv. tv.).
          </p>
          <p>
            <strong className="text-chalk">Esemény-nevezések</strong>: a
            rendezvényeken való részvétel szervezéséhez. Jogalap: szerződés
            teljesítése.
          </p>
        </Section>

        <Section title="3. Adatfeldolgozók">
          <p>
            Supabase Inc. (adatbázis és belépéskezelés, EU-régióban tárolva) ·
            Stripe Payments Europe Ltd. (bankkártyás fizetés — kártyaadataidat
            csak a Stripe látja) · OTP Mobil Kft. / SimplePay (fizetés) ·
            KBOSS.hu Kft. / szamlazz.hu (számlázás) · Vercel Inc. (tárhely).
          </p>
        </Section>

        <Section title="4. Meddig tároljuk az adatokat">
          <p>
            A fiókod adatait a fiók törléséig. A fiók törlésekor a rendelési
            előzményekből minden személyes adatot eltávolítunk; a kiállított
            számlákat a számviteli törvény szerint 8 évig meg kell őrizni (ezt
            a szamlazz.hu rendszerében teljesítjük).
          </p>
        </Section>

        <Section title="5. Jogaid">
          <p>
            Bármikor kérheted az adataidhoz való hozzáférést, azok
            helyesbítését, törlését vagy hordozását. A{" "}
            <Link href="/account" className="font-semibold text-brass">
              Fiókom
            </Link>{" "}
            oldalon saját magad is letöltheted az adataidat (JSON), és
            véglegesen törölheted a fiókodat. Panaszt a NAIH-nál tehetsz
            (naih.hu).
          </p>
        </Section>

        <Section title="6. Sütik">
          <p>
            Kizárólag a belépéshez elengedhetetlenül szükséges sütiket
            használunk (munkamenet-azonosítás). Marketing- vagy
            analitikai sütit nem használunk, ezért süti-hozzájárulást sem
            kérünk.
          </p>
        </Section>
      </main>
    </>
  );
}
