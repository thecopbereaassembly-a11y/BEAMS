import { z } from "zod";
import {
  GENDERS,
  MARITAL_STATUSES,
  ghanaPhone,
  gpsAddress,
  optionalDate,
  optionalText,
} from "./member.schema";

/**
 * What a member may change about THEMSELVES (My profile → Edit, and the
 * "Complete your profile" step after sign-up).
 *
 * Deliberately excludes church-controlled facts: membership status, member
 * number, member-since date, home cell and office notes stay with officers.
 * Baptism IS included — the church chose to let members self-report it.
 * Email is excluded because it is also their sign-in.
 */

/** Fields a member must fill before using BEAMS. */
export const REQUIRED_PROFILE_FIELDS = [
  "gender",
  "date_of_birth",
  "marital_status",
  "primary_phone",
  "residential_address",
] as const;

type ProfileFields = Partial<
  Record<(typeof REQUIRED_PROFILE_FIELDS)[number], unknown>
>;

export function missingProfileFields(member: ProfileFields): string[] {
  return REQUIRED_PROFILE_FIELDS.filter((key) => {
    const v = member[key];
    return (
      v === null ||
      v === undefined ||
      (typeof v === "string" && v.trim() === "")
    );
  });
}

export const isProfileComplete = (member: ProfileFields) =>
  missingProfileFields(member).length === 0;

const requiredChoice = <T extends readonly [string, ...string[]]>(
  values: T,
  message: string,
) =>
  z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.enum(values, { required_error: message, invalid_type_error: message }),
  );

const today = () => new Date().toISOString().slice(0, 10);

/** A checkbox posts "on" when ticked and nothing when not. */
const checkbox = z.preprocess(
  (v) => v === "on" || v === "true" || v === true,
  z.boolean(),
);

export const selfProfileSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(80),
  middle_name: optionalText,
  last_name: z.string().trim().min(1, "Last name is required").max(80),
  preferred_name: optionalText,

  gender: requiredChoice(GENDERS, "Choose your gender"),
  date_of_birth: z
    .string({ required_error: "Enter your date of birth" })
    .trim()
    .min(1, "Enter your date of birth")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date")
    .refine((v) => v <= today(), "Date of birth can't be in the future")
    .refine((v) => v >= "1900-01-01", "Enter a valid date of birth"),
  marital_status: requiredChoice(
    MARITAL_STATUSES,
    "Choose your marital status",
  ),
  wedding_anniversary: optionalDate,

  primary_phone: z
    .string({ required_error: "Enter your phone number" })
    .trim()
    .min(1, "Enter your phone number")
    .pipe(ghanaPhone),
  residential_address: z
    .string({ required_error: "Enter where you live" })
    .trim()
    .min(3, "Enter where you live (area or suburb)")
    .max(200),
  landmark: optionalText,
  gps_address: gpsAddress
    .optional()
    .or(z.literal("").transform(() => undefined)),
  hometown: optionalText,
  nationality: optionalText,

  is_water_baptized: checkbox,
  is_holy_spirit_baptized: checkbox,
});

export type SelfProfileValues = z.output<typeof selfProfileSchema>;

export const SELF_PROFILE_FIELDS = Object.keys(
  selfProfileSchema.shape,
) as (keyof SelfProfileValues)[];
