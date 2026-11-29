import { z } from "zod";

const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional()
  .refine(
    (v) => v === undefined || !Number.isNaN(Date.parse(v)),
    "Enter a valid date",
  );

export const announcementSchema = z
  .object({
    title: z.string().trim().min(1, "Give the announcement a title").max(160),
    body: z.string().trim().min(1, "Write the announcement").max(4000),
    starts_on: z
      .string()
      .trim()
      .min(1, "Choose when it starts showing")
      .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date"),
    ends_on: optionalDate,
    is_pinned: z.preprocess(
      (v) => v === "on" || v === "true" || v === true,
      z.boolean(),
    ),
  })
  .refine((v) => !v.ends_on || v.ends_on >= v.starts_on, {
    message: "The end date must be on or after the start date",
    path: ["ends_on"],
  });

export type AnnouncementValues = z.output<typeof announcementSchema>;

/** Live = showing today (Accra), given a yyyy-mm-dd "today". */
export const isLive = (
  a: { starts_on: string; ends_on: string | null },
  today: string,
) => a.starts_on <= today && (a.ends_on === null || a.ends_on >= today);

export const accraToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(now);
