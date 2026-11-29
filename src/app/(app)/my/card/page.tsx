import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { Alert, PageHeader } from "@/components/ui/primitives";
import { MemberCard } from "@/modules/member-card/member-card";
import { getMemberCard } from "@/modules/member-card/member-card.service";
import { PrintCardButton } from "@/modules/member-card/print-card-button";

export const metadata: Metadata = { title: "My membership card" };

export default async function MyCardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  if (!ctx.memberId) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="My membership card" />
        <Alert>
          Your login is not linked to a member record yet, so there is no card
          to show. Please ask the church office to link it.
        </Alert>
      </div>
    );
  }

  const card = await getMemberCard(ctx.memberId);
  if (!card) redirect("/my");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="print:hidden">
        <PageHeader
          title="My membership card"
          description="Show the QR code to the usher at the entrance to be marked present."
          actions={<PrintCardButton />}
        />
      </div>

      <MemberCard card={card} />

      <ul className="mx-auto mt-5 max-w-2xl space-y-1.5 text-sm text-muted-foreground print:hidden">
        <li>
          • Turn your screen brightness up so the usher can scan it quickly.
        </li>
        <li>
          • Take a screenshot to keep the card handy without the internet.
        </li>
        <li>
          • Need to change your photo?{" "}
          <Link
            href="/my/edit"
            className="text-primary underline underline-offset-4"
          >
            Edit your profile
          </Link>
          .
        </li>
      </ul>
    </div>
  );
}
