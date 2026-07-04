// SimplePay (OTP Mobil) v2 JSON API — server only.
// Docs: https://simplepay.hu/fejlesztoknek — HMAC-SHA384 signatures over the
// raw JSON body, Signature HTTP header both ways.
import crypto from "crypto";

const SANDBOX = process.env.SIMPLEPAY_SANDBOX !== "false";
const BASE = SANDBOX
  ? "https://sandbox.simplepay.hu/payment/v2"
  : "https://secure.simplepay.hu/payment/v2";

function merchant() {
  const id = process.env.SIMPLEPAY_MERCHANT_ID;
  const key = process.env.SIMPLEPAY_SECRET_KEY;
  if (!id || !key || id.startsWith("YOUR")) return null;
  return { id, key };
}

export function simplePayConfigured() {
  return merchant() !== null;
}

export function sign(body: string, key: string) {
  return crypto.createHmac("sha384", key).update(body, "utf8").digest("base64");
}

/** Constant-time-ish signature comparison. */
export function signatureValid(body: string, signature: string | null, key: string) {
  if (!signature) return false;
  const expected = sign(body, key);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getSecretKey() {
  return merchant()?.key ?? null;
}

const salt = () => crypto.randomBytes(16).toString("hex");
// "2026-07-04T18:30:00+00:00" — SimplePay rejects fractional seconds
const isoNoMs = (d: Date) => d.toISOString().split(".")[0] + "+00:00";

/** Start a payment; returns the hosted payment page URL + transaction id. */
export async function startPayment(opts: {
  orderRef: string;
  totalHuf: number;
  customerEmail: string;
  returnUrl: string;
}): Promise<{ paymentUrl: string; transactionId: string }> {
  const m = merchant();
  if (!m) throw new Error("SimplePay nincs beállítva");

  const body = JSON.stringify({
    salt: salt(),
    merchant: m.id,
    orderRef: opts.orderRef,
    currency: "HUF",
    customerEmail: opts.customerEmail,
    language: "HU",
    sdkVersion: "legends-pub/1.0",
    methods: ["CARD"],
    total: String(opts.totalHuf),
    timeout: isoNoMs(new Date(Date.now() + 15 * 60 * 1000)),
    url: opts.returnUrl,
  });

  const res = await fetch(`${BASE}/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Signature: sign(body, m.key) },
    body,
  });
  const text = await res.text();
  if (!signatureValid(text, res.headers.get("signature"), m.key)) {
    throw new Error("SimplePay válasz aláírása érvénytelen");
  }
  const data = JSON.parse(text) as {
    paymentUrl?: string;
    transactionId?: number | string;
    errorCodes?: number[];
  };
  if (!res.ok || data.errorCodes?.length || !data.paymentUrl) {
    throw new Error(`SimplePay hiba: ${data.errorCodes?.join(", ") ?? res.status}`);
  }
  return { paymentUrl: data.paymentUrl, transactionId: String(data.transactionId) };
}

export interface BackRef {
  r: number; // response code, 0 = ok
  t: number; // transaction id
  e: string; // event: SUCCESS | FAIL | TIMEOUT | CANCEL
  m: string; // merchant id
  o: string; // orderRef
}

/** Verify + decode the `r`/`s` params of the customer back-redirect. */
export function parseBackRef(rParam: string, sParam: string): BackRef | null {
  const m = merchant();
  if (!m) return null;
  const json = Buffer.from(rParam, "base64").toString("utf8");
  // Official SDKs sign the decoded JSON; accept the raw base64 too.
  if (!signatureValid(json, sParam, m.key) && !signatureValid(rParam, sParam, m.key)) {
    return null;
  }
  try {
    return JSON.parse(json) as BackRef;
  } catch {
    return null;
  }
}
