import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { signOut } from "@/modules/auth/actions/auth.actions";
import { SelfProfileForm } from "@/modules/membership/components/self-profile-form";
import { PhotoUploader } from "@/modules/membership/components/photo-uploader";
import { getMyProfileStatus } from "@/modules/membership/services/self-profile.service";
import { photoUrl } from "@/modules/membership/services/member-photo.service";

export const metadata: Metadata = { title: "Complete your profile" };

/**
 * First-run step for newly registered members. Lives OUTSIDE the (app) shell,
 * because that shell sends anyone with an incomplete profile here.
 */
export default async function WelcomePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const status = await getMyProfileStatus(ctx);
  if (!status.hasMemberRecord || status.complete || !ctx.memberId)
    redirect("/my");

  const { data: member } = await createAdminClient()
    .from("member")
    .select("*")
    .eq("id", ctx.memberId)
    .maybeSingle();
  if (!member) redirect("/my");

  const name = `${member.first_name} ${member.last_name}`;

  return (
    <main className="min-h-dvh bg-muted/40 px-4 py-8">
      <div className="mx-auto w-full max-w-2xl rounded-xl border bg-card p-5 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt=""
            width={48}
            height={48}
            priority
            className="h-12 w-12 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold">BEAMS</p>
            <p className="text-xs text-muted-foreground">
              The Church of Pentecost · Berea English Assembly
            </p>
          </div>
        </div>

        <h1 className="mt-6 break-words text-xl font-semibold tracking-tight sm:text-2xl">
          Welcome, {member.preferred_name || member.first_name}!
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Before you continue, please complete your profile. This helps the
          church office keep in touch and care for you. Fields marked * are
          required.
        </p>

        <section className="mt-6 rounded-lg border p-4">
          <h2 className="mb-3 text-sm font-semibold">
            Profile photo{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </h2>
          <PhotoUploader
            memberId={member.id}
            name={name}
            photoUrl={await photoUrl(member.photo_path)}
          />
        </section>

        <div className="mt-6">
          <SelfProfileForm mode="complete" defaults={member} />
        </div>

        <form action={signOut} className="mt-6 border-t pt-4 text-center">
          <button
            type="submit"
            className="inline-flex min-h-10 items-center px-2 text-sm text-muted-foreground hover:underline"
          >
            Sign out and finish later
          </button>
        </form>
      </div>
    </main>
  );
}
