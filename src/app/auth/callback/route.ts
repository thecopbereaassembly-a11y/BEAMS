import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { completeSelfSignup } from "@/modules/auth/services/self-signup.service";

/**
 * Landing point for links in Supabase auth emails: sign-up confirmation and
 * password recovery.
 *
 * Turns the one-time credential in the link into a session cookie, provisions
 * a newly confirmed self-sign-up (Member role + pending role requests), then
 * sends the user on to `next`. Two link shapes are supported:
 *
 *  - `?token_hash=…&type=…` — works on ANY device, because nothing but the link
 *    itself is needed. Requires the Supabase email templates to link here (see
 *    docs/16 §3, step 7).
 *  - `?code=…` — Supabase's default (PKCE). Only works in the browser that
 *    started the flow, because the matching verifier lives in its cookies.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next");
  // Same-origin paths only — never redirect to an attacker-supplied host.
  const next =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : type === "recovery"
        ? "/set-password"
        : "/my";
  const isRecovery = type === "recovery" || next === "/set-password";

  const supabase = await createClient();
  let user: User | null = null;

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) user = data.user;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) user = data.user;
  }

  if (!user) {
    return NextResponse.redirect(
      new URL(isRecovery ? "/forgot-password?expired=1" : "/login?link=expired", origin),
    );
  }

  if (!isRecovery) await completeSelfSignup(supabase, user);

  return NextResponse.redirect(new URL(next, origin));
}
