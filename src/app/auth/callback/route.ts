import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for links in Supabase auth emails (password recovery).
 *
 * Turns the one-time credential in the link into a session cookie, then sends
 * the user on to `next`. Two link shapes are supported:
 *
 *  - `?token_hash=…&type=recovery` — works on ANY device, because nothing but
 *    the link itself is needed. Requires the Supabase "Reset Password" email
 *    template to link here (see docs/16 §3).
 *  - `?code=…` — Supabase's default (PKCE). Only works in the browser that
 *    requested the reset, because the matching verifier lives in its cookies.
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
      : "/set-password";

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  return NextResponse.redirect(
    new URL(ok ? next : "/forgot-password?expired=1", origin),
  );
}
