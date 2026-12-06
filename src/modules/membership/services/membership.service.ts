import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthContext } from "@/shared/rbac/can";
import { requirePermission } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import type { TablesUpdate } from "@/shared/types/database.types";
import type { MemberFormValues, MemberListQuery } from "../schemas/member.schema";
import type { MemberImportRow } from "../schemas/member-import.schema";
import * as repo from "../repositories/member.repository";
import type { Member } from "../repositories/member.repository";
import type { ParsedMemberImportRow } from "./import.service";
import { MemberImportMatcher } from "./member-import-matcher";

/**
 * Membership business rules. Framework-agnostic: no React, no Next — so it can
 * be unit-tested directly (docs/03 §3). Permission checks happen here as well
 * as in RLS: belt and braces.
 */

/** Normalize Ghana phone numbers to +233XXXXXXXXX for consistent storage/search. */
export function normalizeGhanaPhone(input?: string): string | undefined {
  if (!input) return undefined;
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+233")) return digits;
  if (digits.startsWith("233")) return `+${digits}`;
  if (digits.startsWith("0")) return `+233${digits.slice(1)}`;
  return digits || undefined;
}

/** "Kwame Mensah" or the preferred name when set. */
export function displayName(member: Pick<Member, "first_name" | "last_name" | "preferred_name">): string {
  return member.preferred_name?.trim()
    ? `${member.preferred_name} ${member.last_name}`
    : `${member.first_name} ${member.last_name}`;
}

/** Age in whole years, or null when no date of birth is recorded. */
export function ageFrom(dateOfBirth: string | null, now = new Date()): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  let age = now.getFullYear() - dob.getFullYear();
  const monthDelta = now.getMonth() - dob.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

function toRow(values: MemberFormValues) {
  return {
    first_name: values.first_name,
    middle_name: values.middle_name ?? null,
    last_name: values.last_name,
    preferred_name: values.preferred_name ?? null,
    gender: values.gender ?? null,
    date_of_birth: values.date_of_birth ?? null,
    marital_status: values.marital_status ?? null,
    wedding_anniversary: values.wedding_anniversary ?? null,
    primary_phone: normalizeGhanaPhone(values.primary_phone) ?? null,
    primary_email: values.primary_email ?? null,
    residential_address: values.residential_address ?? null,
    gps_address: values.gps_address?.toUpperCase() ?? null,
    landmark: values.landmark ?? null,
    current_status: values.current_status,
    joined_on: values.joined_on ?? null,
    home_cell_id: values.home_cell_id ?? null,
    is_water_baptized: values.is_water_baptized,
    is_holy_spirit_baptized: values.is_holy_spirit_baptized,
    notes_summary: values.notes_summary ?? null,
  };
}

export async function listMembers(
  ctx: AuthContext,
  query: MemberListQuery,
): Promise<Result<repo.ListResult>> {
  requirePermission(ctx, "member.read");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  return ok(await repo.listMembers(ctx.assemblyId, query));
}

export async function getMember(
  ctx: AuthContext,
  memberId: string,
): Promise<Result<Member>> {
  requirePermission(ctx, "member.read");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const member = await repo.findMemberById(ctx.assemblyId, memberId);
  if (!member) return err(AppError.notFound("Member not found"));
  return ok(member);
}

export async function createMember(
  ctx: AuthContext,
  values: MemberFormValues,
): Promise<Result<Member>> {
  requirePermission(ctx, "member.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const member = await repo.insertMember({
    ...toRow(values),
    assembly_id: ctx.assemblyId,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });

  // Status history is the source of truth for lifecycle reporting (ADR-007).
  await repo.insertStatusHistory({
    assembly_id: ctx.assemblyId,
    member_id: member.id,
    status: values.current_status,
    reason: "Member created",
    created_by: ctx.userId,
  });

  return ok(member);
}

export interface ImportOutcome {
  inserted: number;
  updated: number;
  skipped: number;
  skippedDetail: { name: string; reason: string }[];
}

/**
 * Insert new members and update existing ones using stable spreadsheet
 * identifiers. Conflicting identifiers are skipped rather than risking an
 * update to the wrong person.
 */
export async function importMembers(
  ctx: AuthContext,
  rows: ParsedMemberImportRow[],
): Promise<Result<ImportOutcome>> {
  requirePermission(ctx, "member.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const existing = await repo.listMembersForImport(ctx.assemblyId);
  const membersById = new Map(existing.map((member) => [member.id, member]));
  const matcher = new MemberImportMatcher(existing, (phone) =>
    normalizeGhanaPhone(phone ?? undefined),
  );
  let admin: ReturnType<typeof createAdminClient> | undefined;

  const outcome: ImportOutcome = { inserted: 0, updated: 0, skipped: 0, skippedDetail: [] };

  for (const imported of rows) {
    const row = imported.values;
    const name = `${row.first_name} ${row.last_name}`.trim();
    const match = matcher.match(row);

    if (match.kind === "conflict") {
      outcome.skipped++;
      outcome.skippedDetail.push({
        name: name || "(unnamed)",
        reason: "Member No, phone, or email match different member records",
      });
      continue;
    }

    if (match.kind === "match") {
      const previous = membersById.get(match.memberId);
      if (!previous) throw new Error("Matched member disappeared during import.");

      const member = await repo.updateMemberRow(
        ctx.assemblyId,
        previous.id,
        buildImportMemberUpdate(imported, ctx.userId),
      );
      await syncImportedOccupation(ctx.assemblyId, member.id, imported, ctx.userId);
      if (previous.current_status !== member.current_status) {
        await repo.insertStatusHistory({
          assembly_id: ctx.assemblyId,
          member_id: member.id,
          status: member.current_status,
          reason: `Changed from ${previous.current_status} during spreadsheet import`,
          created_by: ctx.userId,
        });
      }

      if (!admin) admin = createAdminClient();
      await syncLinkedAccountName(admin, member);
      membersById.set(member.id, member);
      matcher.upsert(member);
      outcome.updated++;
      continue;
    }

    const member = await repo.insertMember({
      ...toRow(row),
      member_no: row.member_no ?? null,
      assembly_id: ctx.assemblyId,
      created_by: ctx.userId,
      updated_by: ctx.userId,
    });
    await syncImportedOccupation(ctx.assemblyId, member.id, imported, ctx.userId);
    await repo.insertStatusHistory({
      assembly_id: ctx.assemblyId,
      member_id: member.id,
      status: member.current_status,
      reason: "Imported from spreadsheet",
      created_by: ctx.userId,
    });
    membersById.set(member.id, member);
    matcher.upsert(member);
    outcome.inserted++;
  }

  return ok(outcome);
}

export function buildImportMemberUpdate(
  imported: ParsedMemberImportRow,
  actorId: string,
): TablesUpdate<"member"> {
  const row = imported.values;
  const fullRow = { ...toRow(row), member_no: row.member_no ?? null };
  const provided = new Set<keyof MemberImportRow>(imported.providedFields);
  const updates: TablesUpdate<"member"> = {
    updated_by: actorId,
  };

  if (provided.has("member_no")) updates.member_no = fullRow.member_no;
  if (provided.has("first_name")) updates.first_name = fullRow.first_name;
  if (provided.has("middle_name")) updates.middle_name = fullRow.middle_name;
  if (provided.has("last_name")) updates.last_name = fullRow.last_name;
  if (provided.has("preferred_name")) updates.preferred_name = fullRow.preferred_name;
  if (provided.has("gender")) updates.gender = fullRow.gender;
  if (provided.has("date_of_birth")) updates.date_of_birth = fullRow.date_of_birth;
  if (provided.has("marital_status")) updates.marital_status = fullRow.marital_status;
  if (provided.has("wedding_anniversary")) updates.wedding_anniversary = fullRow.wedding_anniversary;
  if (provided.has("primary_phone")) updates.primary_phone = fullRow.primary_phone;
  if (provided.has("primary_email")) updates.primary_email = fullRow.primary_email;
  if (provided.has("residential_address")) updates.residential_address = fullRow.residential_address;
  if (provided.has("gps_address")) updates.gps_address = fullRow.gps_address;
  if (provided.has("landmark")) updates.landmark = fullRow.landmark;
  if (provided.has("current_status")) updates.current_status = fullRow.current_status;
  if (provided.has("joined_on")) updates.joined_on = fullRow.joined_on;
  if (provided.has("home_cell_id")) updates.home_cell_id = fullRow.home_cell_id;
  if (provided.has("is_water_baptized")) updates.is_water_baptized = fullRow.is_water_baptized;
  if (provided.has("is_holy_spirit_baptized")) updates.is_holy_spirit_baptized = fullRow.is_holy_spirit_baptized;
  if (provided.has("notes_summary")) updates.notes_summary = fullRow.notes_summary;

  return updates;
}

async function syncImportedOccupation(
  assemblyId: string,
  memberId: string,
  imported: ParsedMemberImportRow,
  actorId: string,
): Promise<void> {
  const { values, providedFields } = imported;
  const occupation: { job_title?: string; employer?: string } = {};
  if (providedFields.includes("occupation_title")) {
    occupation.job_title = values.occupation_title ?? "";
  }
  if (providedFields.includes("employer")) {
    occupation.employer = values.employer ?? "";
  }
  if (Object.keys(occupation).length === 0) return;
  await repo.updateCurrentOccupation(assemblyId, memberId, occupation, actorId);
}

async function syncLinkedAccountName(
  admin: ReturnType<typeof createAdminClient>,
  member: Member,
): Promise<void> {
  const { error } = await admin
    .from("app_user")
    .update({ full_name: displayName(member) })
    .eq("member_id", member.id);

  if (error) throw new Error(`Could not sync the linked account name: ${error.message}`);
}

export async function updateMember(
  ctx: AuthContext,
  memberId: string,
  values: MemberFormValues,
): Promise<Result<Member>> {
  requirePermission(ctx, "member.write");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const existing = await repo.findMemberById(ctx.assemblyId, memberId);
  if (!existing) return err(AppError.notFound("Member not found"));

  const member = await repo.updateMemberRow(ctx.assemblyId, memberId, {
    ...toRow(values),
    updated_by: ctx.userId,
  });

  // Only record history when the status actually changed.
  if (existing.current_status !== values.current_status) {
    await repo.insertStatusHistory({
      assembly_id: ctx.assemblyId,
      member_id: memberId,
      status: values.current_status,
      reason: `Changed from ${existing.current_status}`,
      created_by: ctx.userId,
    });
  }

  return ok(member);
}

export async function deleteMember(
  ctx: AuthContext,
  memberId: string,
): Promise<Result<true>> {
  requirePermission(ctx, "member.delete");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  const existing = await repo.findMemberById(ctx.assemblyId, memberId);
  if (!existing) return err(AppError.notFound("Member not found"));

  await repo.softDeleteMember(ctx.assemblyId, memberId, ctx.userId);
  return ok(true);
}

export async function restoreMember(
  ctx: AuthContext,
  memberId: string,
): Promise<Result<true>> {
  requirePermission(ctx, "member.delete");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));

  await repo.restoreMember(ctx.assemblyId, memberId, ctx.userId);
  return ok(true);
}

export async function memberStatusCounts(
  ctx: AuthContext,
): Promise<Result<Record<string, number>>> {
  requirePermission(ctx, "member.read");
  if (!ctx.assemblyId) return err(AppError.forbidden("No active assembly"));
  return ok(await repo.countMembersByStatus(ctx.assemblyId));
}
