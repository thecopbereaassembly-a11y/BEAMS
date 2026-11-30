import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { Alert, Card, PageHeader } from "@/components/ui/primitives";
import { getMyCounsellorProfile } from "@/modules/counselling/counselling.service";
import { CounsellorProfileForm } from "@/modules/counselling/components/counsellor-profile-form";

export const metadata: Metadata = { title: "My counsellor profile" };

export default async function CounsellorProfilePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/counselling/profile");

  if (!can(ctx, "counselling.counsel")) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="My counsellor profile" />
        <Alert>
          Only people with the Counsellor role have a profile here. An administrator can give you the role
          in Admin → Users.
        </Alert>
      </div>
    );
  }

  const res = await getMyCounsellorProfile(ctx);
  if (!res.ok) return <Alert>{res.error.message}</Alert>;
  const { values, exists, holdsRole } = res.data;

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/counselling/inbox"
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← My inbox
      </Link>
      <PageHeader
        title="My counsellor profile"
        description="This is what members see when they choose a counsellor."
      />

      {!holdsRole && (
        <div className="mb-5">
          <Alert tone="warning">
            You can edit this, but you won&apos;t appear in the directory until you hold the Counsellor role
            (Admin → Users → Edit roles).
          </Alert>
        </div>
      )}
      {exists && !values.is_listed && (
        <div className="mb-5">
          <Alert tone="warning">You&apos;re hidden from the directory. Tick &ldquo;Show me&rdquo; below to appear again.</Alert>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <CounsellorProfileForm defaults={values} />
      </Card>
    </div>
  );
}
