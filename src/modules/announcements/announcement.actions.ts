"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/shared/rbac/can";
import { announcementSchema } from "./announcement.schema";
import { deleteAnnouncement, saveAnnouncement } from "./announcement.service";

export interface AnnouncementFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: Record<string, string>;
}

const FIELDS = ["title", "body", "starts_on", "ends_on", "is_pinned"] as const;

export async function saveAnnouncementAction(
  _prev: AnnouncementFormState,
  formData: FormData,
): Promise<AnnouncementFormState> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const raw = Object.fromEntries(
    FIELDS.map((k) => [k, formData.get(k) ?? undefined]),
  );
  const values = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v : ""]),
  );
  const parsed = announcementSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: "Please check the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values,
    };
  }

  const id = formData.get("id");
  try {
    const result = await saveAnnouncement(
      ctx,
      parsed.data,
      typeof id === "string" && id ? id : undefined,
    );
    if (!result.ok) return { error: result.error.message, values };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return {
        error: "You don't have permission to manage announcements.",
        values,
      };
    }
    console.error("[announcements] save failed", error);
    return {
      error: "We couldn't save the announcement. Please try again.",
      values,
    };
  }

  revalidatePath("/announcements");
  revalidatePath("/dashboard");
  redirect("/announcements?saved=1");
}

export async function deleteAnnouncementAction(
  formData: FormData,
): Promise<void> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const id = formData.get("id");
  if (typeof id !== "string" || !id) return;

  const result = await deleteAnnouncement(ctx, id);
  if (!result.ok) throw new Error(result.error.message);

  revalidatePath("/announcements");
  revalidatePath("/dashboard");
  redirect("/announcements?deleted=1");
}
