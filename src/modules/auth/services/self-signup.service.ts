import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/shared/types/database.types";
import { normalizeGhanaPhone } from "@/modules/membership/services/membership.service";
import {
  SELF_SIGNUP_ROLE,
  filterRequestedRoles,
  isRequestableRole,
  planMemberLink,
} from "../schemas/sign-up.schema";

/**
 * Self sign-up provisioning.
 *
 * Sign-up itself only creates a Supabase auth user, carrying what the person
 * entered in `user_metadata`. NOTHING is written to BEAMS until their email is
 * confirmed — otherwise someone could register with another person's address
 * and be linked to that person's member record.
 *
 * Once confirmed, provisionSelfSignup() runs (from /auth/callback, or on first
 * sign-in) and:
 *   1. links the login to the member with that email, or creates a new member
 *      record flagged for the secretary to verify;
 *   2. grants the Member role immediately;
 *   3. records every other role they asked for as a PENDING role_request,
 *      which grants nothing until an administrator approves it.
 *
 * It is idempotent and does nothing for accounts an administrator created.
 */

/** The assembly that public sign-ups join. Single-assembly today. */
const signupAssemblySlug = () => process.env.SIGNUP_ASSEMBLY_SLUG || "berea-english";

export interface RequestableRole {
  key: string;
  name: string;
  description: string | null;
}

/** Roles shown on the public sign-up page. */
export async function listRequestableRoles(): Promise<RequestableRole[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("role")
    .select("key, name, description, rank")
    .eq("is_assignable", true)
    .order("rank");
  if (error) throw new Error(`Failed to load roles: ${error.message}`);
  return (data ?? [])
    .filter((r) => isRequestableRole(r.key))
    .map((r) => ({ key: r.key, name: r.name, description: r.description }));
}

interface SignupMetadata {
  self_signup?: boolean;
  full_name?: string;
  phone?: string;
  requested_role_keys?: unknown;
}

export type ProvisionOutcome = "provisioned" | "already" | "skipped";

/**
 * Provision (if needed) for a user who has just got a session, then re-mint
 * their access token so it carries the new assembly + Member role claims.
 * Never throws: a failure is logged and the person simply sees the
 * "not linked yet" state until an administrator steps in.
 */
export async function completeSelfSignup(
  supabase: SupabaseClient<Database>,
  user: User,
): Promise<ProvisionOutcome> {
  try {
    const outcome = await provisionSelfSignup(user);
    if (outcome === "provisioned") await supabase.auth.refreshSession();
    return outcome;
  } catch (error) {
    console.error("[self-signup] provisioning failed", { userId: user.id, error });
    return "skipped";
  }
}

export async function provisionSelfSignup(user: User): Promise<ProvisionOutcome> {
  const meta = (user.user_metadata ?? {}) as SignupMetadata;

  // Only accounts created through the sign-up page, and only once verified.
  if (meta.self_signup !== true || !user.email || !user.email_confirmed_at) return "skipped";

  const admin = createAdminClient();

  // Already set up (by an earlier sign-in, or by an administrator)?
  const { data: existingRoles } = await admin
    .from("user_assembly_role")
    .select("id")
    .eq("app_user_id", user.id)
    .limit(1);
  if (existingRoles?.length) return "already";

  const { data: assembly } = await admin
    .from("assembly")
    .select("id")
    .eq("slug", signupAssemblySlug())
    .eq("is_active", true)
    .maybeSingle();
  if (!assembly) throw new Error(`Sign-up assembly "${signupAssemblySlug()}" was not found.`);

  const { data: roles } = await admin.from("role").select("id, key").eq("is_assignable", true);
  const roleIdByKey = new Map((roles ?? []).map((r) => [r.key, r.id]));
  const memberRoleId = roleIdByKey.get(SELF_SIGNUP_ROLE);
  if (!memberRoleId) throw new Error(`The "${SELF_SIGNUP_ROLE}" role is missing.`);

  const email = user.email.toLowerCase();
  const fullName = (meta.full_name ?? "").trim() || email.split("@")[0] || "New member";
  const phone = normalizeGhanaPhone(meta.phone);

  // ── 1. Member record ──────────────────────────────────────────────────────
  const { data: emailMatch } = await admin
    .from("member")
    .select("id")
    .eq("assembly_id", assembly.id)
    .ilike("primary_email", email)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  let linkedToOtherLogin = false;
  if (emailMatch) {
    const { data: owner } = await admin
      .from("app_user")
      .select("id")
      .eq("member_id", emailMatch.id)
      .neq("id", user.id)
      .limit(1)
      .maybeSingle();
    linkedToOtherLogin = Boolean(owner);
  }

  let phoneMatchId: string | null = null;
  if (!emailMatch && phone) {
    const { data: phoneMatch } = await admin
      .from("member")
      .select("id")
      .eq("assembly_id", assembly.id)
      .eq("primary_phone", phone)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle();
    phoneMatchId = phoneMatch?.id ?? null;
  }

  const plan = planMemberLink({
    emailMatch: emailMatch ? { id: emailMatch.id, linkedToOtherLogin } : null,
    phoneMatchId,
  });

  let memberId: string;
  if (plan.kind === "link") {
    memberId = plan.memberId;
  } else {
    const parts = fullName.split(/\s+/);
    const firstName = parts[0] ?? fullName;
    const lastName = parts.length > 1 ? parts.slice(1).join(" ") : firstName;
    const today = new Date().toISOString().slice(0, 10);
    const note = [
      `Self-registered through the BEAMS sign-up page on ${today}. Please verify these details.`,
      plan.possibleDuplicateOf
        ? `Possible duplicate of an existing member record (${plan.possibleDuplicateOf}) — check before merging.`
        : null,
    ]
      .filter(Boolean)
      .join(" ");

    const { data: created, error } = await admin
      .from("member")
      .insert({
        assembly_id: assembly.id,
        first_name: firstName,
        last_name: lastName,
        primary_email: email,
        primary_phone: phone ?? null,
        current_status: "member",
        joined_on: today,
        notes_summary: note,
      })
      .select("id")
      .single();
    if (error || !created) throw new Error(`Could not create the member record: ${error?.message}`);
    memberId = created.id;
  }

  // ── 2. Profile ────────────────────────────────────────────────────────────
  const { error: profileErr } = await admin.from("app_user").upsert(
    { id: user.id, email, full_name: fullName, member_id: memberId, is_active: true },
    { onConflict: "id" },
  );
  if (profileErr) throw new Error(`Could not create the profile: ${profileErr.message}`);

  // ── 3. Everything above Member waits for an administrator ─────────────────
  const requested = filterRequestedRoles(meta.requested_role_keys, roleIdByKey.keys());
  if (requested.length > 0) {
    const { error: reqErr } = await admin.from("role_request").insert(
      requested.map((key) => ({
        assembly_id: assembly.id,
        app_user_id: user.id,
        role_id: roleIdByKey.get(key) as string,
      })),
    );
    // A duplicate pending request is harmless; anything else is a real failure.
    if (reqErr && reqErr.code !== "23505") {
      throw new Error(`Could not record the role requests: ${reqErr.message}`);
    }
  }

  // ── 4. Member role — LAST, because its presence marks provisioning as done.
  // If anything above failed, the next sign-in retries the whole thing safely
  // (the member record re-links by email; duplicate requests are ignored).
  const { error: roleErr } = await admin.from("user_assembly_role").upsert(
    {
      app_user_id: user.id,
      assembly_id: assembly.id,
      role_id: memberRoleId,
      is_primary: true,
      is_active: true,
    },
    { onConflict: "app_user_id,assembly_id,role_id" },
  );
  if (roleErr) throw new Error(`Could not grant the Member role: ${roleErr.message}`);

  return "provisioned";
}
