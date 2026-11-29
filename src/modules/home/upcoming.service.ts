import "server-only";
import { createClient } from "@/lib/supabase/server";
import { can, type AuthContext } from "@/shared/rbac/can";

export interface UpcomingProgram {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  is_all_day: boolean;
  location: string | null;
}

/**
 * The next few church programmes. Runs through the caller's RLS-bound client,
 * so people only ever see events they are allowed to read.
 */
export async function listUpcomingPrograms(
  ctx: AuthContext,
  limit = 5,
): Promise<UpcomingProgram[]> {
  if (!ctx.assemblyId || !can(ctx, "event.read")) return [];
  const supabase = await createClient();

  // From the start of today (Accra = UTC+0), so today's evening service still shows.
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const { data } = await supabase
    .from("event")
    .select("id, title, starts_at, ends_at, is_all_day, location")
    .eq("assembly_id", ctx.assemblyId)
    .is("deleted_at", null)
    .neq("status", "cancelled")
    .gte("starts_at", startOfToday.toISOString())
    .order("starts_at")
    .limit(limit);
  return data ?? [];
}
