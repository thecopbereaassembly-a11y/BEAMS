"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/shared/rbac/can";
import {
  createUserSchema,
  createUser,
  setUserActive,
  setUserRoles,
  resetUserPassword,
  decideRoleRequest,
} from "./users.module";

export interface UserFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: string;
  /** Shown ONCE after creating a user, for the admin to pass on. */
  tempPassword?: string;
  createdEmail?: string;
}

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

export async function createUserAction(
  _prev: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Your session has expired." };

  const parsed = createUserSchema.safeParse({
    full_name: str(formData, "full_name"),
    email: str(formData, "email"),
    role_keys: formData.getAll("role_keys").filter((v): v is string => typeof v === "string"),
  });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  try {
    const result = await createUser(ctx, parsed.data);
    if (!result.ok) return { error: result.error.message };

    revalidatePath("/admin/users");
    return {
      success: result.data.reused
        ? "This email already had a login — its role and password were updated."
        : "User created.",
      tempPassword: result.data.tempPassword,
      createdEmail: parsed.data.email,
    };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { error: "You do not have permission to manage users." };
    }
    return { error: error instanceof Error ? error.message : "Could not create the user." };
  }
}

export async function setUserRolesAction(
  _prev: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Your session has expired." };

  const appUserId = str(formData, "appUserId");
  if (!appUserId) return { error: "Missing user." };
  const roleKeys = formData.getAll("role_keys").filter((v): v is string => typeof v === "string");
  if (roleKeys.length === 0) {
    return { fieldErrors: { role_keys: ["Choose at least one role."] } };
  }

  try {
    const result = await setUserRoles(ctx, appUserId, roleKeys);
    if (!result.ok) return { error: result.error.message };
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${appUserId}`);
    return { success: "Roles updated." };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { error: "You do not have permission to manage users." };
    }
    return { error: error instanceof Error ? error.message : "Could not update roles." };
  }
}

export async function resetUserPasswordAction(
  _prev: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const ctx = await getAuthContext();
  if (!ctx) return { error: "Your session has expired." };

  const appUserId = str(formData, "appUserId");
  if (!appUserId) return { error: "Missing user." };

  try {
    const result = await resetUserPassword(ctx, appUserId);
    if (!result.ok) return { error: result.error.message };
    return {
      success: "Password reset. Give the new temporary password below to the user.",
      tempPassword: result.data.tempPassword,
      createdEmail: result.data.email ?? undefined,
    };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { error: "You do not have permission to manage users." };
    }
    return { error: error instanceof Error ? error.message : "Could not reset the password." };
  }
}

/** Approve or decline a role someone asked for when they signed up. */
export async function decideRoleRequestAction(formData: FormData): Promise<void> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const requestId = str(formData, "requestId");
  const decision = str(formData, "decision");
  if (!requestId || (decision !== "approve" && decision !== "decline")) return;

  const result = await decideRoleRequest(ctx, requestId, decision === "approve");
  // "Already decided" (e.g. another admin got there first) just refreshes.
  if (!result.ok && result.error.code !== "conflict" && result.error.code !== "not_found") {
    throw new Error(result.error.message);
  }

  revalidatePath("/admin/users");
}

export async function toggleUserActiveAction(formData: FormData): Promise<void> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const appUserId = str(formData, "appUserId");
  const active = str(formData, "active") === "true";
  if (!appUserId) return;

  const result = await setUserActive(ctx, appUserId, active);
  if (!result.ok) throw new Error(result.error.message);

  revalidatePath("/admin/users");
}
