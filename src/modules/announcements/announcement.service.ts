import "server-only";
import { createClient } from "@/lib/supabase/server";
import { can, requirePermission, type AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import { accraToday, type AnnouncementValues } from "./announcement.schema";

/**
 * Announcements run through the caller's own (RLS-bound) client: the database
 * decides who sees what — live ones for everyone in the assembly, all of them
 * for people with communication.write.
 */

export interface Announcement {
  id: string;
  title: string;
  body: string;
  starts_on: string;
  ends_on: string | null;
  is_pinned: boolean;
  created_at: string;
}

const COLUMNS = "id, title, body, starts_on, ends_on, is_pinned, created_at";

/** What's showing today, pinned first, newest first. */
export async function listLiveAnnouncements(
  ctx: AuthContext,
  limit = 20,
): Promise<Announcement[]> {
  if (!ctx.assemblyId) return [];
  const today = accraToday();
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcement")
    .select(COLUMNS)
    .eq("assembly_id", ctx.assemblyId)
    .is("deleted_at", null)
    .lte("starts_on", today)
    .or(`ends_on.is.null,ends_on.gte.${today}`)
    .order("is_pinned", { ascending: false })
    .order("starts_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Everything (scheduled, live, expired) — for people who manage announcements. */
export async function listAllAnnouncements(
  ctx: AuthContext,
): Promise<Announcement[]> {
  if (!ctx.assemblyId || !can(ctx, "communication.write")) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcement")
    .select(COLUMNS)
    .eq("assembly_id", ctx.assemblyId)
    .is("deleted_at", null)
    .order("starts_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  return data ?? [];
}

export async function getAnnouncement(
  ctx: AuthContext,
  id: string,
): Promise<Announcement | null> {
  if (!ctx.assemblyId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcement")
    .select(COLUMNS)
    .eq("id", id)
    .eq("assembly_id", ctx.assemblyId)
    .is("deleted_at", null)
    .maybeSingle();
  return data;
}

const toRow = (v: AnnouncementValues) => ({
  title: v.title,
  body: v.body,
  starts_on: v.starts_on,
  ends_on: v.ends_on ?? null,
  is_pinned: v.is_pinned,
});

export async function saveAnnouncement(
  ctx: AuthContext,
  values: AnnouncementValues,
  id?: string,
): Promise<Result<{ id: string }>> {
  requirePermission(ctx, "communication.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  const supabase = await createClient();

  if (id) {
    const { data, error } = await supabase
      .from("announcement")
      .update({ ...toRow(values), updated_by: ctx.userId })
      .eq("id", id)
      .eq("assembly_id", ctx.assemblyId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error)
      throw new Error(`Could not save the announcement: ${error.message}`);
    if (!data)
      return err(AppError.notFound("That announcement no longer exists."));
    return ok({ id: data.id });
  }

  const { data, error } = await supabase
    .from("announcement")
    .insert({
      ...toRow(values),
      assembly_id: ctx.assemblyId,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error)
    throw new Error(`Could not post the announcement: ${error.message}`);
  return ok({ id: data.id });
}

export async function deleteAnnouncement(
  ctx: AuthContext,
  id: string,
): Promise<Result<true>> {
  requirePermission(ctx, "communication.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("announcement")
    .update({ deleted_at: new Date().toISOString(), updated_by: ctx.userId })
    .eq("id", id)
    .eq("assembly_id", ctx.assemblyId);
  if (error)
    throw new Error(`Could not delete the announcement: ${error.message}`);
  return ok(true);
}
