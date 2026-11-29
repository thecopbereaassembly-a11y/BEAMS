"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import {
  selfProfileSchema,
  SELF_PROFILE_FIELDS,
} from "../schemas/self-profile.schema";
import { updateMyProfile } from "../services/self-profile.service";
import {
  removeMemberPhoto,
  setMemberPhoto,
} from "../services/member-photo.service";

export interface SelfProfileFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: string;
  /** What was submitted, so the form can show it again after an error. */
  values?: Record<string, string>;
}

/** Save the signed-in member's own details. `mode=complete` is the first-run step. */
export async function updateMyProfileAction(
  _prev: SelfProfileFormState,
  formData: FormData,
): Promise<SelfProfileFormState> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const raw = Object.fromEntries(
    SELF_PROFILE_FIELDS.map((key) => [key, formData.get(key) ?? undefined]),
  );
  const values = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v : ""]),
  );
  const parsed = selfProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values,
    };
  }

  try {
    const result = await updateMyProfile(ctx, parsed.data);
    if (!result.ok) return { error: result.error.message, values };
  } catch (error) {
    console.error("[profile] save failed", error);
    return {
      error: "We couldn't save your details. Please try again.",
      values,
    };
  }

  revalidatePath("/", "layout");
  if (formData.get("mode") === "complete") redirect("/my?welcome=1");
  redirect("/my?saved=1");
}

export interface PhotoActionResult {
  ok: boolean;
  error?: string;
}

/** Upload a (browser-cropped) photo for yourself, or — for officers — any member. */
export async function uploadMemberPhotoAction(
  formData: FormData,
): Promise<PhotoActionResult> {
  const ctx = await getAuthContext();
  if (!ctx)
    return {
      ok: false,
      error: "Your session has expired. Please sign in again.",
    };

  const memberId = formData.get("memberId");
  const file = formData.get("photo");
  if (typeof memberId !== "string" || !(file instanceof File)) {
    return { ok: false, error: "Choose a photo first." };
  }

  try {
    const result = await setMemberPhoto(ctx, memberId, file);
    if (!result.ok) return { ok: false, error: result.error.message };
  } catch (error) {
    console.error("[photo] upload failed", error);
    return {
      ok: false,
      error: "We couldn't save that photo. Please try again.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeMemberPhotoAction(
  formData: FormData,
): Promise<PhotoActionResult> {
  const ctx = await getAuthContext();
  if (!ctx)
    return {
      ok: false,
      error: "Your session has expired. Please sign in again.",
    };

  const memberId = formData.get("memberId");
  if (typeof memberId !== "string")
    return { ok: false, error: "Missing member." };

  try {
    const result = await removeMemberPhoto(ctx, memberId);
    if (!result.ok) return { ok: false, error: result.error.message };
  } catch (error) {
    console.error("[photo] remove failed", error);
    return {
      ok: false,
      error: "We couldn't remove the photo. Please try again.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
