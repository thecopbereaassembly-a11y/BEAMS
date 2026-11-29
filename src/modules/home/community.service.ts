import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission, type AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";

/**
 * The assembly's WhatsApp group invite link, kept in assembly_setting so the
 * church office can change it in Settings without a code change.
 */
const KEY = "whatsapp_group_url";

/** Only real WhatsApp invite links — never an arbitrary URL on everyone's home page. */
export function cleanWhatsAppLink(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" || url.hostname !== "chat.whatsapp.com")
      return null;
    const code = url.pathname.replace(/^\/+|\/+$/g, "");
    if (!/^[A-Za-z0-9]{10,40}$/.test(code)) return null;
    return `https://chat.whatsapp.com/${code}`; // drop tracking parameters
  } catch {
    return null;
  }
}

export async function getWhatsAppGroupUrl(
  assemblyId: string | null,
): Promise<string | null> {
  if (!assemblyId) return null;
  const { data } = await createAdminClient()
    .from("assembly_setting")
    .select("value")
    .eq("assembly_id", assemblyId)
    .eq("key", KEY)
    .maybeSingle();
  const url = (data?.value as { url?: unknown } | null)?.url;
  return typeof url === "string" ? cleanWhatsAppLink(url) : null;
}

/** Save (or clear, with an empty string) the WhatsApp link. */
export async function setWhatsAppGroupUrl(
  ctx: AuthContext,
  input: string,
): Promise<Result<true>> {
  requirePermission(ctx, "settings.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  const admin = createAdminClient();

  if (input.trim() === "") {
    await admin
      .from("assembly_setting")
      .delete()
      .eq("assembly_id", ctx.assemblyId)
      .eq("key", KEY);
    return ok(true);
  }
  const url = cleanWhatsAppLink(input);
  if (!url) {
    return err(
      AppError.validation(
        {
          whatsapp_url: [
            "Paste a WhatsApp group invite link, like https://chat.whatsapp.com/…",
          ],
        },
        "That isn't a WhatsApp group link.",
      ),
    );
  }
  const { error } = await admin
    .from("assembly_setting")
    .upsert(
      {
        assembly_id: ctx.assemblyId,
        key: KEY,
        value: { url },
        updated_by: ctx.userId,
      },
      { onConflict: "assembly_id,key" },
    );
  if (error) throw new Error(`Could not save the link: ${error.message}`);
  return ok(true);
}
