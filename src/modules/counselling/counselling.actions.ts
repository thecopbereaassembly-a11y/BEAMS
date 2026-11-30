"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { LIMITS, rateLimit } from "@/lib/security/rate-limit";
import {
  counsellorProfileSchema,
  messageBodySchema,
  startConversationSchema,
} from "./counselling.schema";
import {
  closeConversation,
  saveMyCounsellorProfile,
  sendMessage,
  startConversation,
  type ChatMessage,
} from "./counselling.service";

export interface CounselFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: Record<string, string>;
  saved?: boolean;
}

export async function startConversationAction(
  _prev: CounselFormState,
  formData: FormData,
): Promise<CounselFormState> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/counselling");

  const raw = {
    counsellor_profile_id: String(formData.get("counsellor_profile_id") ?? ""),
    identity: String(formData.get("identity") ?? ""),
    share_phone: formData.get("share_phone") === "on" ? "on" : "",
    topic: String(formData.get("topic") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
  const parsed = startConversationSchema.safeParse({
    ...raw,
    share_phone: raw.share_phone === "on",
  });
  if (!parsed.success)
    return { fieldErrors: parsed.error.flatten().fieldErrors, values: raw };

  if (!rateLimit(`counsel-start:${ctx.userId}`, LIMITS.counselStart).allowed)
    return {
      error: "You've started several conversations in the last hour. Please try again a little later.",
      values: raw,
    };

  const res = await startConversation(ctx, parsed.data);
  if (!res.ok)
    return { error: res.error.message, fieldErrors: res.error.fieldErrors, values: raw };

  revalidatePath("/counselling");
  redirect(`/counselling/c/${res.data.id}`);
}

export async function sendCounselMessageAction(
  conversationId: string,
  body: string,
): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { ok: false, error: "Please sign in again." };

  const parsed = messageBodySchema.safeParse(body);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your message" };

  if (!rateLimit(`counsel-msg:${ctx.userId}`, LIMITS.counselMessage).allowed)
    return { ok: false, error: "You're sending messages very quickly. Please wait a moment." };

  const res = await sendMessage(ctx, conversationId, parsed.data);
  if (!res.ok) return { ok: false, error: res.error.message };
  return { ok: true, message: res.data };
}

export async function closeConversationAction(conversationId: string): Promise<void> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  await closeConversation(ctx, conversationId);
  revalidatePath(`/counselling/c/${conversationId}`);
  revalidatePath("/counselling");
}

export async function saveCounsellorProfileAction(
  _prev: CounselFormState,
  formData: FormData,
): Promise<CounselFormState> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/counselling/profile");

  const raw = {
    display_name: String(formData.get("display_name") ?? ""),
    title: String(formData.get("title") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    availability: String(formData.get("availability") ?? ""),
  };
  const parsed = counsellorProfileSchema.safeParse({
    ...raw,
    expertise: formData.getAll("expertise").map(String),
    is_accepting: formData.get("is_accepting") === "on",
    is_listed: formData.get("is_listed") === "on",
  });
  if (!parsed.success)
    return { fieldErrors: parsed.error.flatten().fieldErrors, values: raw };

  const res = await saveMyCounsellorProfile(ctx, parsed.data);
  if (!res.ok) return { error: res.error.message, values: raw };

  revalidatePath("/counselling");
  revalidatePath("/counselling/profile");
  return { saved: true };
}
