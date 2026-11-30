import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { ConnectivityBanner } from "@/components/shell/connectivity-banner";
import {
  getMyProfileStatus,
  mustCompleteProfile,
} from "@/modules/membership/services/self-profile.service";
import { photoUrl } from "@/modules/membership/services/member-photo.service";
import { unreadCounsellingCount } from "@/modules/counselling/counselling.service";

/**
 * Authenticated app shell. Resolves the AuthContext once (React `cache`
 * de-dupes it for the whole render) and uses it to filter navigation.
 *
 * Ordinary members whose profile is missing required details are sent to
 * /welcome first; officers just see a reminder.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const profileStatus = await getMyProfileStatus(ctx);
  if (!profileStatus.complete && mustCompleteProfile(ctx)) redirect("/welcome");

  const supabase = await createClient();

  const [{ data: profile }, { data: assembly }, avatarUrl, unreadCounselling] = await Promise.all([
    supabase
      .from("app_user")
      .select("full_name")
      .eq("id", ctx.userId)
      .maybeSingle(),
    ctx.assemblyId
      ? supabase
          .from("assembly")
          .select("name")
          .eq("id", ctx.assemblyId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    photoUrl(profileStatus.photoPath),
    unreadCounsellingCount(ctx),
  ]);
  const badges = { "/counselling": unreadCounselling };

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        ctx={ctx}
        userName={profile?.full_name ?? "User"}
        assemblyName={assembly?.name ?? "No assembly"}
        avatarUrl={avatarUrl}
        badges={badges}
      />
      <ConnectivityBanner />
      {!profileStatus.complete && (
        <div className="border-b bg-warning/10 px-4 py-2 text-center text-sm text-warning print:hidden">
          Your profile is missing some details.{" "}
          <Link
            href="/my/edit"
            className="font-medium underline underline-offset-4"
          >
            Complete it now
          </Link>
        </div>
      )}
      {/* The page itself scrolls (not an inner box), so phones get native
          scrolling, pull-to-refresh and a collapsing address bar. */}
      <div className="flex flex-1">
        <AppSidebar ctx={ctx} badges={badges} />
        <main className="min-w-0 flex-1 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
