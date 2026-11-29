import { z } from "zod";

/** The role every self-registered person receives immediately. */
export const SELF_SIGNUP_ROLE = "member";

/**
 * Roles that can never be requested from the public sign-up page. An
 * administrator assigns these directly. `member` is listed because it is
 * granted automatically, not requested.
 */
export const NON_REQUESTABLE_ROLES: ReadonlySet<string> = new Set([
  SELF_SIGNUP_ROLE,
  "super_admin",
  "auditor",
  "reviewer",
]);

export const isRequestableRole = (key: string) => !NON_REQUESTABLE_ROLES.has(key);

/**
 * Keeps only roles that may be requested AND exist in `available` — the value
 * came from the browser (and later from user metadata), so it is untrusted.
 */
export function filterRequestedRoles(requested: unknown, available: Iterable<string>): string[] {
  if (!Array.isArray(requested)) return [];
  const allowed = new Set([...available].filter(isRequestableRole));
  return [...new Set(requested.filter((k): k is string => typeof k === "string"))].filter((k) =>
    allowed.has(k),
  );
}

export const signUpSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .max(20)
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number"),
    password: z.string().min(8, "Password must be at least 8 characters").max(72),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role_keys: z.array(z.string().trim().min(1)).default([]),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignUpValues = z.output<typeof signUpSchema>;

export type MemberLinkPlan =
  | { kind: "link"; memberId: string }
  | { kind: "create"; possibleDuplicateOf: string | null };

/**
 * Decides how a new login joins the member list.
 *
 * Only a VERIFIED email may link to an existing record — linking grants the
 * new login that person's giving and attendance history. A phone number is
 * not verified, so a phone match never links; it only flags the new record
 * as a possible duplicate for the secretary to check.
 */
export function planMemberLink(input: {
  emailMatch: { id: string; linkedToOtherLogin: boolean } | null;
  phoneMatchId: string | null;
}): MemberLinkPlan {
  if (input.emailMatch && !input.emailMatch.linkedToOtherLogin) {
    return { kind: "link", memberId: input.emailMatch.id };
  }
  return {
    kind: "create",
    possibleDuplicateOf: input.emailMatch?.id ?? input.phoneMatchId ?? null,
  };
}
