"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/shared/rbac/can";
import { memberIdFromScan } from "@/modules/member-card/scan-link";
import {
  markPresent,
  searchDoorMembers,
  type DoorMember,
  type MarkOutcome,
} from "../services/door.service";

export type DoorResult =
  | { ok: true; outcome: MarkOutcome; member: DoorMember; presentCount: number }
  | { ok: false; error: string };

/**
 * Mark one person present. `who` is either a member id (from the name search)
 * or whatever text a QR code contained (from the scanner).
 */
export async function markPresentAction(
  sessionId: string,
  who: string,
): Promise<DoorResult> {
  const ctx = await getAuthContext();
  if (!ctx)
    return {
      ok: false,
      error: "Your session has expired. Please sign in again.",
    };

  const memberId =
    memberIdFromScan(who) ?? (/^[0-9a-f-]{36}$/i.test(who) ? who : null);
  if (!memberId)
    return { ok: false, error: "That QR code isn't a BEAMS membership card." };

  try {
    const result = await markPresent(ctx, sessionId, memberId);
    if (!result.ok) return { ok: false, error: result.error.message };
    if (result.data.outcome === "marked")
      revalidatePath(`/attendance/${sessionId}`);
    return { ok: true, ...result.data };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return {
        ok: false,
        error: "Only ushers and attendance officers can mark attendance.",
      };
    }
    console.error("[door] mark failed", error);
    return {
      ok: false,
      error: "Couldn't save that. Check the connection and try again.",
    };
  }
}

export async function searchDoorMembersAction(
  query: string,
): Promise<DoorMember[]> {
  const ctx = await getAuthContext();
  if (!ctx) return [];
  try {
    return await searchDoorMembers(ctx, query);
  } catch {
    return [];
  }
}
