import { z } from "zod";

/**
 * Ministries and Departments. Berea's ministries are Children's, Evangelism,
 * Pentecost Men's, Women's and Youth; its departments are Media, Ushering,
 * Choir & Instrumentalists and Berean Theatre. Both live in the `ministry`
 * table, told apart by `category` (migration 0023).
 */

export const MINISTRY_CATEGORIES = ["ministry", "department"] as const;
export type MinistryCategory = (typeof MINISTRY_CATEGORIES)[number];

/** Older values (movement, committee, blank) count as ministries. */
export const asCategory = (v: unknown): MinistryCategory =>
  v === "department" ? "department" : "ministry";

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const optionalUuid = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional()
  .refine(
    (v) => v === undefined || z.string().uuid().safeParse(v).success,
    "Invalid selection",
  );

export const ministryFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  code: optionalText,
  category: z.preprocess(asCategory, z.enum(MINISTRY_CATEGORIES)),
  description: optionalText,
  leader_member_id: optionalUuid,
  is_active: z.coerce.boolean().default(true),
});

export type MinistryFormValues = z.output<typeof ministryFormSchema>;

export const ministryListQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.enum(MINISTRY_CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export type MinistryListQuery = z.output<typeof ministryListQuerySchema>;

export const ministryMemberSchema = z.object({
  member_id: z.string().uuid("Select a member"),
});

export const CATEGORY_LABELS: Record<MinistryCategory, string> = {
  ministry: "Ministry",
  department: "Department",
};
