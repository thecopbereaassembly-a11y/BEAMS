import { z } from "zod";

export const MIN_GIFT_GHS = 1;
export const MAX_GIFT_GHS = 50_000;

export const giveSchema = z.object({
  contribution_type_id: z.string().uuid("Choose what you are giving towards"),
  // Checked as text, so cedis-and-pesewas like 1.15 aren't tripped up by
  // floating-point maths (1.15 * 100 = 114.99999…).
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine((v) => v !== "", "Enter an amount")
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Enter an amount like 50 or 12.50")
    .transform(Number)
    .refine(
      (n) => n >= MIN_GIFT_GHS,
      `The smallest gift online is GHS ${MIN_GIFT_GHS}`,
    )
    .refine(
      (n) => n <= MAX_GIFT_GHS,
      `For gifts above GHS ${MAX_GIFT_GHS.toLocaleString()}, please contact the finance office`,
    ),
});

export type GiveValues = z.output<typeof giveSchema>;

/** Paystack's channel → our contribution_channel enum. */
export function toContributionChannel(
  channel: string | null | undefined,
): "momo" | "card" | "bank" | "other" {
  switch (channel) {
    case "mobile_money":
      return "momo";
    case "card":
      return "card";
    case "bank":
    case "bank_transfer":
      return "bank";
    default:
      return "other";
  }
}

/** Paystack's final statuses we record; anything else means "still waiting". */
export function finalStatus(
  status: string,
): "success" | "failed" | "abandoned" | null {
  if (status === "success") return "success";
  if (status === "failed" || status === "reversed") return "failed";
  if (status === "abandoned") return "abandoned";
  return null;
}
