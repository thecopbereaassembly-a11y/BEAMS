import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { Alert, PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { MemberCard } from "@/modules/member-card/member-card";
import { getMemberCard } from "@/modules/member-card/member-card.service";
import { PrintCardButton } from "@/modules/member-card/print-card-button";

export const metadata: Metadata = { title: "Membership card" };

/** For the church office: view or print any member's card (e.g. for members without a smartphone). */
export default async function MemberCardPage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!can(ctx, "member.read")) {
    return <Alert>You do not have permission to view members.</Alert>;
  }

  // RLS confirms this member belongs to the officer's assembly.
  const supabase = await createClient();
  const { data: visible } = await supabase
    .from("member")
    .select("id")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!visible) notFound();

  const card = await getMemberCard(memberId);
  if (!card) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="print:hidden">
        <Link
          href={`/members/${memberId}`}
          className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          ← Back to member
        </Link>
        <PageHeader
          title="Membership card"
          description="Print it for members who don't use a smartphone."
          actions={<PrintCardButton />}
        />
      </div>
      <MemberCard card={card} />
    </div>
  );
}
