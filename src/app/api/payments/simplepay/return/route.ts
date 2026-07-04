// Customer lands here coming back from the SimplePay hosted page.
// The actual paid status is set by the IPN; this only routes the browser.
import { NextResponse } from "next/server";
import { parseBackRef } from "@/lib/simplepay";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const site = process.env.NEXT_PUBLIC_SITE_URL!;
  const r = url.searchParams.get("r");
  const s = url.searchParams.get("s");
  const ref = r && s ? parseBackRef(r, s) : null;

  if (!ref) {
    return NextResponse.redirect(`${site}/checkout?simplepay=invalid`);
  }
  if (ref.e === "SUCCESS") {
    return NextResponse.redirect(`${site}/orders/${ref.o}?paid=1`);
  }
  // FAIL / TIMEOUT / CANCEL: cart is untouched, order stays pending
  return NextResponse.redirect(
    `${site}/checkout?simplepay=${ref.e.toLowerCase()}`,
  );
}
