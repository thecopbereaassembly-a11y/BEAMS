import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { Alert, EmptyState, PageHeader } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { listCounsellors, listInbox } from "@/modules/counselling/counselling.service";
import { ConversationList } from "@/modules/counselling/components/conversation-list";

export const metadata: Metadata = { title: "Counselling inbox" };

export default async function InboxPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/counselling/inbox");

  if (!can(ctx, "counselling.counsel")) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Counselling inbox" />
        <Alert>
          This inbox is for church counsellors. If you&apos;d like to talk to someone, go to{" "}
          <Link href="/counselling" className="font-medium underline underline-offset-4">
            Counselling
          </Link>
          .
        </Alert>
      </div>
    );
  }

  const [items, counsellors] = await Promise.all([listInbox(ctx), listCounsellors(ctx)]);
  const listed = counsellors.some((c) => c.isMe);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/counselling"
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← Counselling
      </Link>
      <PageHeader
        title="My counselling inbox"
        description="Conversations members have started with you. Only you and the member can read them."
        actions={
          <Link href="/counselling/profile" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Edit my profile
          </Link>
        }
      />

      {!listed && (
        <div className="mb-5">
          <Alert tone="warning">
            Members can&apos;t find you yet.{" "}
            <Link href="/counselling/profile" className="font-medium underline underline-offset-4">
              Set up your counsellor profile
            </Link>{" "}
            to appear in the directory.
          </Alert>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="When a member chooses you, their conversation appears here."
        />
      ) : (
        <ConversationList items={items} />
      )}
    </div>
  );
}
