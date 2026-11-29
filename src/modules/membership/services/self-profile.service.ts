import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import { normalizeGhanaPhone } from "./membership.service";
import {
  isProfileComplete,
  type SelfProfileValues,
} from "../schemas/self-profile.schema";

/**
 * A member editing THEIR OWN record. RLS gives members read-only access to
 * their row, so the write goes through the service role — but only ever to
 * `ctx.memberId`, and only with the whitelisted self-editable fields that
 * selfProfileSchema produced. Church-controlled fields cannot be reached.
 */

/** Ordinary members must complete their profile; officers are only reminded. */
export const mustCompleteProfile = (ctx: AuthContext) =>
  !ctx.isSuperAdmin && ctx.roleKeys.every((k) => k === "member");

export interface MyProfileStatus {
  hasMemberRecord: boolean;
  complete: boolean;
  photoPath: string | null;
}

/** Cheap per-request check used by the app shell (deduped with `cache`). */
export const getMyProfileStatus = cache(
  async (ctx: AuthContext): Promise<MyProfileStatus> => {
    if (!ctx.memberId)
      return { hasMemberRecord: false, complete: true, photoPath: null };
    const admin = createAdminClient();
    const { data } = await admin
      .from("member")
      .select(
        "gender, date_of_birth, marital_status, primary_phone, residential_address, photo_path",
      )
      .eq("id", ctx.memberId)
      .maybeSingle();
    if (!data)
      return { hasMemberRecord: false, complete: true, photoPath: null };
    return {
      hasMemberRecord: true,
      complete: isProfileComplete(data),
      photoPath: data.photo_path,
    };
  },
);

export async function updateMyProfile(
  ctx: AuthContext,
  values: SelfProfileValues,
): Promise<Result<true>> {
  if (!ctx.memberId) {
    return err(
      AppError.forbidden("Your login is not linked to a member record yet."),
    );
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("member")
    .update({
      first_name: values.first_name,
      middle_name: values.middle_name ?? null,
      last_name: values.last_name,
      preferred_name: values.preferred_name ?? null,
      gender: values.gender,
      date_of_birth: values.date_of_birth,
      marital_status: values.marital_status,
      wedding_anniversary: values.wedding_anniversary ?? null,
      primary_phone:
        normalizeGhanaPhone(values.primary_phone) ?? values.primary_phone,
      residential_address: values.residential_address,
      landmark: values.landmark ?? null,
      gps_address: values.gps_address?.toUpperCase() ?? null,
      hometown: values.hometown ?? null,
      nationality: values.nationality ?? null,
      is_water_baptized: values.is_water_baptized,
      is_holy_spirit_baptized: values.is_holy_spirit_baptized,
      updated_by: ctx.userId,
    })
    .eq("id", ctx.memberId)
    .is("deleted_at", null);
  if (error) throw new Error(`Could not save your profile: ${error.message}`);

  // Keep the sign-in name (top bar, user lists) in step with the record.
  const fullName = [
    values.preferred_name || values.first_name,
    values.last_name,
  ].join(" ");
  await admin
    .from("app_user")
    .update({ full_name: fullName })
    .eq("id", ctx.userId);

  return ok(true);
}
