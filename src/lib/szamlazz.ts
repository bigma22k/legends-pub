// szamlazz.hu Szamla Agent client — server only.
// XML API: one multipart POST per invoice; result comes back in the
// szlahu_* response headers. https://docs.szamlazz.hu/
import { budapestDate } from "./events";

const AGENT_URL = "https://www.szamlazz.hu/szamla/";

function agentKey() {
  const key = process.env.SZAMLAZZ_AGENT_KEY;
  if (!key || key.startsWith("YOUR")) return null;
  return key;
}

export function szamlazzConfigured() {
  return agentKey() !== null;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export interface InvoiceLine {
  name: string;
  quantity: number;
  grossUnitHuf: number; // VAT-inclusive, as shown on the menu
  vatRate: number; // 0 | 5 | 18 | 27
}

export interface InvoiceBuyer {
  name: string;
  zip: string;
  city: string;
  address: string;
  email: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Issue a paid e-invoice; returns the invoice number (e.g. E-LGND-2026-42). */
export async function createInvoice(opts: {
  orderRef: string;
  paymentMethod: string; // shows on the invoice, e.g. "Bankkártya"
  buyer: InvoiceBuyer;
  lines: InvoiceLine[];
}): Promise<string> {
  const key = agentKey();
  if (!key) throw new Error("Számlázz.hu nincs beállítva");

  const today = budapestDate(new Date());
  const items = opts.lines
    .map((l) => {
      const gross = l.grossUnitHuf * l.quantity;
      const net = round2(gross / (1 + l.vatRate / 100));
      const vat = round2(gross - net);
      return `    <tetel>
      <megnevezes>${esc(l.name)}</megnevezes>
      <mennyiseg>${l.quantity}</mennyiseg>
      <mennyisegiEgyseg>db</mennyisegiEgyseg>
      <nettoEgysegar>${round2(net / l.quantity)}</nettoEgysegar>
      <afakulcs>${l.vatRate}</afakulcs>
      <nettoErtek>${net}</nettoErtek>
      <afaErtek>${vat}</afaErtek>
      <bruttoErtek>${gross}</bruttoErtek>
    </tetel>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<xmlszamla xmlns="http://www.szamlazz.hu/xmlszamla" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.szamlazz.hu/xmlszamla https://www.szamlazz.hu/szamla/docs/xsds/agent/xmlszamla.xsd">
  <beallitasok>
    <szamlaagentkulcs>${esc(key)}</szamlaagentkulcs>
    <eszamla>true</eszamla>
    <szamlaLetoltes>false</szamlaLetoltes>
    <valaszVerzio>1</valaszVerzio>
  </beallitasok>
  <fejlec>
    <keltDatum>${today}</keltDatum>
    <teljesitesDatum>${today}</teljesitesDatum>
    <fizetesiHataridoDatum>${today}</fizetesiHataridoDatum>
    <fizmod>${esc(opts.paymentMethod)}</fizmod>
    <penznem>HUF</penznem>
    <szamlaNyelve>hu</szamlaNyelve>
    <megjegyzes>Legends Pub online rendelés</megjegyzes>
    <rendelesSzam>${esc(opts.orderRef)}</rendelesSzam>
    <fizetve>true</fizetve>
  </fejlec>
  <elado></elado>
  <vevo>
    <nev>${esc(opts.buyer.name)}</nev>
    <irsz>${esc(opts.buyer.zip)}</irsz>
    <telepules>${esc(opts.buyer.city)}</telepules>
    <cim>${esc(opts.buyer.address)}</cim>
    <email>${esc(opts.buyer.email)}</email>
    <sendEmail>true</sendEmail>
  </vevo>
  <tetelek>
${items}
  </tetelek>
</xmlszamla>`;

  const form = new FormData();
  form.append(
    "action-xmlagentxmlfile",
    new Blob([xml], { type: "text/xml" }),
    "invoice.xml",
  );
  const res = await fetch(AGENT_URL, { method: "POST", body: form });

  const error = res.headers.get("szlahu_error");
  const invoiceNumber = res.headers.get("szlahu_szamlaszam");
  if (error || !invoiceNumber) {
    let msg = error ?? `HTTP ${res.status}`;
    try { msg = decodeURIComponent(msg); } catch { /* keep raw */ }
    throw new Error(`Számlázz.hu hiba: ${msg}`);
  }
  return invoiceNumber;
}
