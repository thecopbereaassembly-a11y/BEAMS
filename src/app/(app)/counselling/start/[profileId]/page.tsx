import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { Alert, Card, PageHeader } from "@/components/ui/primitives";
import { getCounsellor } from "@/modules/counselling/counselling.service";
import { CounsellorCard } from "@/modules/counselling/components/counsellor-card";
import { StartConversationForm } from "@/modules/counselling/components/start-conversation-form";

export const metadata: Metadata = { title: "Talk to a counsellor" };

export default async function StartConversationPage({
  params,
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;
  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/counselling/start/${profileId}`);

  const counsellor = await getCounsellor(ctx, profileId);
  if (!counsellor) notFound();
  if (counsellor.isMe) redirect("/counselling");

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/counselling"
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← All counsellors
      </Link>
      <PageHeader title={`Talk to ${counsellor.name}`} />

      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <CounsellorCard counsellor={counsellor} showAction={false} />
        </div>
        <Card className="p-5 sm:p-6">
          {counsellor.isAccepting ? (
            <StartConversationForm
              profileId={counsellor.profileId}
              counsellorName={counsellor.name}
              expertise={counsellor.expertise}
            />
          ) : (
            <Alert tone="warning">
              {counsellor.name} isn&apos;t taking new conversations right now. Please{" "}
              <Link href="/counselling" className="font-medium underline underline-offset-4">
                choose another counsellor
              </Link>
              .
            </Alert>
          )}
        </Card>
      </div>
    </div>
  );
}
