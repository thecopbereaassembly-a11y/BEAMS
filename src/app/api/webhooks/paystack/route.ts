import { NextResponse, type NextRequest } from "next/server";
import { isValidWebhookSignature } from "@/modules/giving/paystack";
import { settlePayment } from "@/modules/giving/giving.service";

/**
 * Paystack calls this when a payment finishes — even if the giver closed the
 * page before returning to BEAMS. The signature proves it came from Paystack;
 * settlePayment still re-checks the payment with Paystack's API before
 * recording anything, and records each payment once.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (
    !isValidWebhookSignature(raw, request.headers.get("x-paystack-signature"))
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (
    event.event === "charge.success" &&
    typeof reference === "string" &&
    reference.startsWith("BEAMS-")
  ) {
    try {
      await settlePayment(reference);
    } catch (e) {
      console.error("[paystack webhook] settle failed", e);
      // Non-2xx makes Paystack retry later.
      return NextResponse.json({ ok: false }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}
