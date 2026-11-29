import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, PageHeader } from "@/components/ui/primitives";
import { SelfProfileForm } from "@/modules/membership/components/self-profile-form";
import { PhotoUploader } from "@/modules/membership/components/photo-uploader";
import { photoUrl } from "@/modules/membership/services/member-photo.service";

export const metadata: Metadata = { title: "Edit my profile" };

export default async function EditMyProfilePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  if (!ctx.memberId) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Edit my profile" />
        <Alert>
          Your login is not linked to a member record yet. Ask the church office
          to link it, then you can edit your details here.
        </Alert>
      </div>
    );
  }

  // Self-scope RLS: a member can read exactly their own row.
  const supabase = await createClient();
  const { data: member } = await supabase
    .from("member")
    .select("*")
    .eq("id", ctx.memberId)
    .maybeSingle();
  if (!member) redirect("/my");

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/my"
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← Back to my profile
      </Link>
      <PageHeader
        title="Edit my profile"
        description="Keep your details up to date so the church can stay in touch."
      />

      <Card className="mb-5 p-5">
        <h2 className="mb-3 text-sm font-semibold">Profile photo</h2>
        <PhotoUploader
          memberId={member.id}
          name={`${member.first_name} ${member.last_name}`}
          photoUrl={await photoUrl(member.photo_path)}
        />
      </Card>

      <Card className="p-5">
        <SelfProfileForm mode="edit" defaults={member} />
        <p className="mt-5 border-t pt-4 text-xs text-muted-foreground">
          Your email address, membership status, member number, home cell and
          &ldquo;member since&rdquo; date are kept by the church office. Please
          speak to them if any of those need changing.
        </p>
      </Card>
    </div>
  );
}
