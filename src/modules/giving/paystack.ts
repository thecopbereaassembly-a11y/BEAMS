import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Minimal Paystack client (https://paystack.com/docs/api/).
 *
 * Only the server talks to Paystack, with the SECRET key from the environment.
 * Test keys (sk_test_…) take no real money; switch to live keys (sk_live_…)
 * once the church's Paystack business account is verified.
 */

const API = "https://api.paystack.co";

const secret = () => process.env.PAYSTACK_SECRET_KEY?.trim() || null;

/** Online giving appears only once a Paystack key is configured. */
export const isGivingEnabled = () => Boolean(secret());
export const isTestMode = () => secret()?.startsWith("sk_test_") ?? false;

export interface PaystackTransaction {
  status: string; // 'success' | 'failed' | 'abandoned' | 'ongoing' | 'pending' | …
  reference: string;
  amount: number; // in pesewas
  currency: string;
  channel: string | null;
  paid_at: string | null;
  customer?: { email?: string | null } | null;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const key = secret();
  if (!key)
    throw new Error(
      "Online giving is not configured (PAYSTACK_SECRET_KEY is missing).",
    );
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: T;
  };
  if (!res.ok || !body.status || body.data === undefined) {
    throw new Error(`Paystack: ${body.message ?? `HTTP ${res.status}`}`);
  }
  return body.data;
}

/** Start a payment; returns the Paystack checkout page to send the giver to. */
export async function initializeTransaction(input: {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<{ authorizationUrl: string }> {
  const data = await call<{ authorization_url: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: input.amountPesewas,
        currency: "GHS",
        reference: input.reference,
        callback_url: input.callbackUrl,
        channels: ["mobile_money", "card"],
        metadata: input.metadata,
      }),
    },
  );
  return { authorizationUrl: data.authorization_url };
}

/** Ask Paystack directly what happened — never trust a redirect or webhook body alone. */
export function verifyTransaction(
  reference: string,
): Promise<PaystackTransaction> {
  return call<PaystackTransaction>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
}

/** Webhooks are signed: HMAC-SHA512 of the raw body with our secret key. */
export function isValidWebhookSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const key = secret();
  if (!key || !signature) return false;
  const expected = createHmac("sha512", key).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** GHS 50.00 → 5000 pesewas, without floating-point surprises. */
export const toPesewas = (ghs: number) => Math.round(ghs * 100);
