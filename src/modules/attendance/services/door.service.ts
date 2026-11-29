import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, type AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import { photoUrl } from "@/modules/membership/services/member-photo.service";
import * as repo from "../repositories/attendance.repository";

/**
 * Marking attendance at the door — by scanning a membership card's QR code or
 * by searching a name. Built for ushers, who hold attendance.write but NOT
 * member.read: they get a member's name, photo and number, nothing else.
 *
 * The write itself goes through the normal repository (RLS-bound, idempotent
 * per session+member), exactly like the roster screen.
 */

export interface DoorMember {
  id: string;
  name: string;
  memberNo: string | null;
  photoUrl: string | null;
}

export interface DoorSession {
  id: string;
  label: string;
  serviceDate: string;
}

export type MarkOutcome = "marked" | "already";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const displayName = (m: {
  first_name: string;
  last_name: string;
  preferred_name: string | null;
}) => `${m.preferred_name?.trim() || m.first_name} ${m.last_name}`;

export const accraToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(
    new Date(),
  );

/** Sessions an usher can mark into: open ones from the last 2 days, newest first. */
export async function listDoorSessions(
  ctx: AuthContext,
): Promise<DoorSession[]> {
  requirePermission(ctx, "attendance.read");
  if (!ctx.assemblyId) return [];
  const supabase = await createClient();
  const since = new Date(Date.now() - 2 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const { data } = await supabase
    .from("attendance_session")
    .select("id, title, service_date, service_type:service_type_id(name)")
    .eq("assembly_id", ctx.assemblyId)
    .eq("status", "open")
    .is("deleted_at", null)
    .gte("service_date", since)
    .order("service_date", { ascending: false })
    .limit(10);
  return (data ?? []).map((s) => {
    const type = (s.service_type as { name?: string } | null)?.name;
    return {
      id: s.id,
      serviceDate: s.service_date,
      label: s.title || type || "Service",
    };
  });
}

async function loadSession(ctx: AuthContext, sessionId: string) {
  if (!UUID.test(sessionId)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_session")
    .select("id, assembly_id, status, title, service_date")
    .eq("id", sessionId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data || data.assembly_id !== ctx.assemblyId) return null;
  return data;
}

async function loadMember(
  ctx: AuthContext,
  memberId: string,
): Promise<DoorMember | null> {
  if (!UUID.test(memberId)) return null;
  const { data } = await createAdminClient()
    .from("member")
    .select(
      "id, assembly_id, first_name, last_name, preferred_name, member_no, photo_path",
    )
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data || data.assembly_id !== ctx.assemblyId) return null;
  return {
    id: data.id,
    name: displayName(data),
    memberNo: data.member_no,
    photoUrl: await photoUrl(data.photo_path),
  };
}

export async function getDoorMember(ctx: AuthContext, memberId: string) {
  requirePermission(ctx, "attendance.write");
  return loadMember(ctx, memberId);
}

/** Is this member already marked present in this session? (time of check-in, if so) */
export async function presentAt(
  sessionId: string,
  memberId: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_record")
    .select("status, check_in_at")
    .eq("session_id", sessionId)
    .eq("member_id", memberId)
    .maybeSingle();
  return data && (data.status === "present" || data.status === "late")
    ? (data.check_in_at ?? "")
    : null;
}

export async function countPresent(sessionId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("attendance_record")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .in("status", ["present", "late"]);
  return count ?? 0;
}

export async function markPresent(
  ctx: AuthContext,
  sessionId: string,
  memberId: string,
): Promise<
  Result<{ outcome: MarkOutcome; member: DoorMember; presentCount: number }>
> {
  requirePermission(ctx, "attendance.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const session = await loadSession(ctx, sessionId);
  if (!session)
    return err(AppError.notFound("That service could not be found."));
  if (session.status !== "open") {
    return err(
      new AppError("validation", "This service is closed for attendance."),
    );
  }

  const member = await loadMember(ctx, memberId);
  if (!member) {
    return err(
      AppError.notFound("This card isn't for a member of this assembly."),
    );
  }

  if ((await presentAt(sessionId, memberId)) !== null) {
    return ok({
      outcome: "already",
      member,
      presentCount: await countPresent(sessionId),
    });
  }

  await repo.upsertMarks(
    ctx.assemblyId,
    [
      {
        session_id: sessionId,
        member_id: memberId,
        status: "present",
        client_uuid: randomUUID(),
        captured_offline: false,
      },
    ],
    ctx.userId,
  );
  return ok({
    outcome: "marked",
    member,
    presentCount: await countPresent(sessionId),
  });
}

/** Name or membership-number search for marking someone without their card. */
export async function searchDoorMembers(
  ctx: AuthContext,
  query: string,
): Promise<DoorMember[]> {
  requirePermission(ctx, "attendance.write");
  if (!ctx.assemblyId) return [];

  // Strip characters that have meaning in PostgREST filters.
  const words = query
    .replace(/[,()*%\\:"']/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 4);
  if (words.length === 0) return [];

  let q = createAdminClient()
    .from("member")
    .select("id, first_name, last_name, preferred_name, member_no, photo_path")
    .eq("assembly_id", ctx.assemblyId)
    .is("deleted_at", null)
    .not("current_status", "in", "(deceased,transferred_out)");
  for (const w of words) {
    q = q.or(
      `first_name.ilike.%${w}%,last_name.ilike.%${w}%,preferred_name.ilike.%${w}%,middle_name.ilike.%${w}%,member_no.ilike.%${w}%`,
    );
  }
  const { data } = await q.order("first_name").limit(12);

  return Promise.all(
    (data ?? []).map(async (m) => ({
      id: m.id,
      name: displayName(m),
      memberNo: m.member_no,
      photoUrl: await photoUrl(m.photo_path),
    })),
  );
}
