"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/shared/rbac/can";
import { setWhatsAppGroupUrl } from "./community.service";

export interface LinkFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: string;
}

export async function saveWhatsAppLinkAction(
  _prev: LinkFormState,
  fd: FormData,
): Promise<LinkFormState> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Your session has expired." };
  const input = fd.get("whatsapp_url");
  try {
    const res = await setWhatsAppGroupUrl(
      ctx,
      typeof input === "string" ? input : "",
    );
    if (!res.ok)
      return { error: res.error.message, fieldErrors: res.error.fieldErrors };
  } catch (error) {
    if (error instanceof ForbiddenError)
      return { error: "You do not have permission for that." };
    return { error: "Could not save the link. Please try again." };
  }
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { success: "Saved." };
}
