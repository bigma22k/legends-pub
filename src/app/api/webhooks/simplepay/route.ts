// SimplePay IPN: called server-to-server after a successful payment.
// Verifies the HMAC signature, flips the order pending -> paid, and echoes
// the payload back signed with receiveDate (required by SimplePay).
import { createAdminClient } from "@/lib/supabase/admin";
import { createInvoiceForOrder } from "@/lib/invoice";
import { getSecretKey, sign, signatureValid } from "@/lib/simplepay";

export async function POST(req: Request) {
  const key = getSecretKey();
  if (!key) return new Response("not configured", { status: 503 });

  const body = await req.text();
  if (!signatureValid(body, req.headers.get("signature"), key)) {
    return new Response("invalid signature", { status: 400 });
  }

  const ipn = JSON.parse(body) as {
    orderRef?: string;
    transactionId?: number | string;
    status?: string;
  };

  if (ipn.orderRef && ipn.status === "FINISHED") {
    const admin = createAdminClient();
    const { data: order } = await admin
      .from("orders")
      .select("id, status, payment_provider")
      .eq("id", ipn.orderRef)
      .maybeSingle();
    // only pending simplepay orders move to paid; repeated IPNs are no-ops
    if (order && order.payment_provider === "simplepay" && order.status === "pending") {
      await admin
        .from("orders")
        .update({ status: "paid", payment_ref: String(ipn.transactionId ?? "") })
        .eq("id", order.id);
      await createInvoiceForOrder(order.id).catch((e) =>
        console.error("invoice failed for order", order.id, e),
      );
    }
  }

  // confirmation: original JSON + receiveDate, signed
  const confirmation = JSON.stringify({
    ...JSON.parse(body),
    receiveDate: new Date().toISOString().split(".")[0] + "+00:00",
  });
  return new Response(confirmation, {
    headers: {
      "Content-Type": "application/json",
      Signature: sign(confirmation, key),
    },
  });
}
