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

  const [{ data: profile }, { data: assembly }, avatarUrl] = await Promise.all([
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
  ]);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        ctx={ctx}
        userName={profile?.full_name ?? "User"}
        assemblyName={assembly?.name ?? "No assembly"}
        avatarUrl={avatarUrl}
      />
      <ConnectivityBanner />
      {!profileStatus.complete && (
        <div className="border-b bg-warning/10 px-4 py-2 text-center text-sm text-warning">
          Your profile is missing some details.{" "}
          <Link
            href="/my/edit"
            className="font-medium underline underline-offset-4"
          >
            Complete it now
          </Link>
        </div>
      )}
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar ctx={ctx} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
