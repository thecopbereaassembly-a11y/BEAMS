import { z } from "zod";

/** Areas a counsellor can say they help with. Members can filter by these. */
export const EXPERTISE_AREAS = [
  "Marriage & relationships",
  "Pre-marital counselling",
  "Family & parenting",
  "Youth & students",
  "Grief & loss",
  "Faith & spiritual growth",
  "Stress, anxiety & emotional health",
  "Career, work & finances",
  "Addiction & recovery",
  "Conflict & forgiveness",
  "Health & illness",
] as const;

export type ExpertiseArea = (typeof EXPERTISE_AREAS)[number];

export const isExpertiseArea = (v: string): v is ExpertiseArea =>
  (EXPERTISE_AREAS as readonly string[]).includes(v);

export const MAX_MESSAGE_CHARS = 2000;
/** How many open conversations one member may have at a time. */
export const MAX_OPEN_CONVERSATIONS = 5;

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((v) => v || null);

export const counsellorProfileSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Enter the name members will see")
    .max(80, "Keep the name under 80 characters"),
  title: optionalText(60, "Title"),
  expertise: z
    .array(z.string())
    .transform((list) => [...new Set(list.filter(isExpertiseArea))])
    .refine((list) => list.length > 0, "Choose at least one area you can help with"),
  bio: optionalText(600, "About you"),
  availability: optionalText(160, "Availability"),
  is_accepting: z.boolean(),
  is_listed: z.boolean(),
});

export type CounsellorProfileValues = z.output<typeof counsellorProfileSchema>;

export const messageBodySchema = z
  .string()
  .transform((v) => v.replace(/\r\n/g, "\n").trim())
  .refine((v) => v.length > 0, "Write a message first")
  .refine(
    (v) => v.length <= MAX_MESSAGE_CHARS,
    `Messages can be up to ${MAX_MESSAGE_CHARS} characters`,
  );

export const startConversationSchema = z
  .object({
    counsellor_profile_id: z.string().uuid("Choose a counsellor"),
    identity: z.enum(["anonymous", "named"], {
      errorMap: () => ({ message: "Choose how you'd like to appear" }),
    }),
    share_phone: z.boolean(),
    topic: z
      .string()
      .trim()
      .transform((v) => (isExpertiseArea(v) ? v : null)),
    message: messageBodySchema,
  })
  // Anonymous means anonymous: never pass a phone number along with it.
  .transform((v) => ({
    ...v,
    share_phone: v.identity === "named" && v.share_phone,
  }));

export type StartConversationValues = z.output<typeof startConversationSchema>;

/** Unambiguous characters (no 0/O, 1/I/L) for anonymous chat codes. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** "Anonymous · K7Q2" — lets a counsellor tell anonymous chats apart. */
export function anonymousLabel(randomBytes: Uint8Array): string {
  const code = Array.from(randomBytes.slice(0, 4), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
  return `Anonymous · ${code}`;
}

export type Speaker = "member" | "counsellor";

/** Is there a message from the OTHER person that this viewer hasn't seen? */
export function isUnread(
  c: {
    last_sender: string;
    last_message_at: string;
    requester_read_at: string | null;
    counsellor_read_at: string | null;
  },
  viewer: Speaker,
): boolean {
  if (c.last_sender === viewer) return false;
  const readAt = viewer === "member" ? c.requester_read_at : c.counsellor_read_at;
  return !readAt || new Date(readAt).getTime() < new Date(c.last_message_at).getTime();
}
