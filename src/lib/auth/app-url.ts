import "server-only";
import { headers } from "next/headers";

const isLocalUrl = (url?: string) =>
  !url || /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(url);

/**
 * The public base URL to put in links inside auth emails (no trailing slash).
 *
 * The configured NEXT_PUBLIC_APP_URL wins — unless it is missing or still the
 * localhost default while the request came from a real host (a deployment whose
 * env var was never set). Supabase's redirect allow-list is the final guard, so
 * a spoofed Host header cannot send links to a foreign site.
 */
export async function resolveAppUrl(): Promise<string> {
  const requestHeaders = await headers();
  const proto = requestHeaders.get("x-forwarded-proto") ?? "https";
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const requestOrigin = host ? `${proto}://${host}` : undefined;

  const configured = process.env.NEXT_PUBLIC_APP_URL || undefined;
  const appUrl =
    (isLocalUrl(configured) && !isLocalUrl(requestOrigin) ? requestOrigin : configured) ??
    requestOrigin ??
    "http://localhost:3100";

  return appUrl.replace(/\/$/, "");
}
