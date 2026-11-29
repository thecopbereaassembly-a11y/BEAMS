"use server";

import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { resolveAppUrl } from "@/lib/auth/app-url";
import { isGivingEnabled } from "./paystack";
import { giveSchema } from "./giving.schema";
import { startGiving } from "./giving.service";

export interface GiveFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: Record<string, string>;
}

export async function startGivingAction(
  _prev: GiveFormState,
  formData: FormData,
): Promise<GiveFormState> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/give");
  if (!isGivingEnabled())
    return { error: "Online giving isn't switched on yet." };

  const raw = {
    contribution_type_id: String(formData.get("contribution_type_id") ?? ""),
    amount: String(formData.get("amount") ?? ""),
  };
  const parsed = giveSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values: raw };
  }

  let url: string;
  try {
    const appUrl = await resolveAppUrl();
    const res = await startGiving(ctx, parsed.data, `${appUrl}/give/complete`);
    if (!res.ok)
      return {
        error: res.error.message,
        fieldErrors: res.error.fieldErrors,
        values: raw,
      };
    url = res.data.authorizationUrl;
  } catch (e) {
    console.error("[giving] start failed", e);
    return {
      error:
        "We couldn't reach the payment service. Please try again in a moment.",
      values: raw,
    };
  }
  redirect(url); // off to Paystack's secure checkout
}
