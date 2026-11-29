"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolveAppUrl } from "@/lib/auth/app-url";
import { rateLimit, clientKey, LIMITS } from "@/lib/security/rate-limit";
import { loginSchema } from "../schemas/login.schema";
import { resetPasswordSchema } from "../schemas/reset-password.schema";
import { signUpSchema } from "../schemas/sign-up.schema";
import { completeSelfSignup } from "../services/self-signup.service";

export interface AuthFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  emailSent?: boolean;
}

const tooMany = (retryAfterSeconds: number, what: string) => {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return `Too many ${what}. Please try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`;
};

/**
 * Sign in with email + password. Thin controller: validate (Zod) → delegate to
 * Supabase Auth → redirect. Errors come back as typed state for the form
 * (docs/07 §3). Auth errors are intentionally generic — we never reveal whether
 * an email exists.
 */
export async function signIn(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return {
        error: "Please confirm your email address first — use the link we emailed you.",
      };
    }
    return { error: "Incorrect email or password. Please try again." };
  }

  // A self-registered person who confirmed their email elsewhere is set up on
  // their first sign-in. No-op for everyone else.
  const outcome = await completeSelfSignup(supabase, data.user);

  const next = formData.get("next");
  revalidatePath("/", "layout");
  redirect(
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
      ? next
      : outcome === "provisioned"
        ? "/my"
        : "/dashboard",
  );
}

export interface SignUpFormState extends AuthFormState {
  /** Account created; the person must confirm their email before signing in. */
  checkEmail?: boolean;
  email?: string;
}

/**
 * Public self sign-up. Creates the auth user only; BEAMS access (Member role,
 * member record, pending role requests) is provisioned once the email is
 * confirmed — see self-signup.service.ts.
 */
export async function signUp(
  _prev: SignUpFormState,
  formData: FormData,
): Promise<SignUpFormState> {
  const parsed = signUpSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? undefined,
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    role_keys: formData.getAll("role_keys").filter((v): v is string => typeof v === "string"),
  });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const limit = rateLimit(clientKey(await headers(), "sign-up"), LIMITS.signUp);
  if (!limit.allowed) return { error: tooMany(limit.retryAfterSeconds, "sign-up attempts") };

  const supabase = await createClient();
  const appUrl = await resolveAppUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback?next=/my`,
      data: {
        self_signup: true,
        full_name: parsed.data.full_name,
        phone: parsed.data.phone ?? null,
        // Untrusted until provisioning re-filters it against the role table.
        requested_role_keys: parsed.data.role_keys,
      },
    },
  });

  if (error) {
    if (error.code === "signup_disabled") {
      return { error: "Sign-up is not open yet. Please ask the church office to create your account." };
    }
    if (error.code === "weak_password") {
      return { fieldErrors: { password: [error.message] } };
    }
    if (error.code === "over_email_send_rate_limit") {
      return { error: "We can't send more emails right now. Please try again in a little while." };
    }
    // An existing email is reported the same way as success (below) so the
    // form never reveals who has an account.
    if (error.code !== "user_already_exists") {
      console.error("[sign-up] failed", error);
      return { error: "We couldn't create your account. Please try again." };
    }
  }

  // Email confirmation switched off in Supabase → there is already a session.
  if (data?.session && data.user) {
    await completeSelfSignup(supabase, data.user);
    revalidatePath("/", "layout");
    redirect("/my");
  }

  return { checkEmail: true, email: parsed.data.email };
}

/** Send a password recovery email without revealing whether the address exists. */
export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({ email: formData.get("email") });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  // Every accepted request sends an email — cap it per client so the form
  // cannot be used to flood someone's inbox or burn the sending quota.
  const limit = rateLimit(clientKey(await headers(), "password-reset"), LIMITS.passwordReset);
  if (!limit.allowed) return { error: tooMany(limit.retryAfterSeconds, "reset requests") };

  const supabase = await createClient();
  const appUrl = await resolveAppUrl();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/auth/callback?next=/set-password`,
  });

  return { emailSent: true };
}

/** Sign out and return to the login screen. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
