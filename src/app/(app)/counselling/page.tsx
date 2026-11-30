import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EyeOff, FolderLock, Inbox, Lock, PhoneCall, UserCog } from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { buttonVariants } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { EXPERTISE_AREAS, isExpertiseArea } from "@/modules/counselling/counselling.schema";
import {
  listCounsellors,
  listInbox,
  listMyConversations,
} from "@/modules/counselling/counselling.service";
import { CounsellorCard } from "@/modules/counselling/components/counsellor-card";
import { ConversationList } from "@/modules/counselling/components/conversation-list";

export const metadata: Metadata = { title: "Counselling" };

export default async function CounsellingPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/counselling");

  const { area } = await searchParams;
  const isCounsellor = can(ctx, "counselling.counsel");
  const [counsellors, mine, inbox] = await Promise.all([
    listCounsellors(ctx),
    listMyConversations(ctx),
    isCounsellor ? listInbox(ctx) : Promise.resolve([]),
  ]);

  const filter = area && isExpertiseArea(area) ? area : null;
  const shown = filter ? counsellors.filter((c) => c.expertise.includes(filter)) : counsellors;
  const areasInUse = EXPERTISE_AREAS.filter((a) => counsellors.some((c) => c.expertise.includes(a)));
  const inboxUnread = inbox.filter((c) => c.unread).length;
  const meListed = counsellors.some((c) => c.isMe);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Counselling"
        description="Talk privately with one of the church's counsellors. You choose who — and whether they see your name."
      />

      {(isCounsellor || can(ctx, "counselling.read")) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {isCounsellor && (
            <Card className="border-primary/30 bg-primary/5 p-4">
              <p className="font-medium">You&apos;re a counsellor</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {meListed
                  ? inboxUnread > 0
                    ? `${inboxUnread} conversation${inboxUnread === 1 ? " has" : "s have"} new messages.`
                    : "Members can find you in the directory below."
                  : "Set up your profile so members can find you."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/counselling/inbox" className={cn(buttonVariants({ size: "sm" }))}>
                  <Inbox aria-hidden className="h-4 w-4" />
                  My inbox
                  {inboxUnread > 0 && (
                    <span className="rounded-full bg-primary-foreground px-1.5 text-xs font-semibold text-primary">
                      {inboxUnread}
                    </span>
                  )}
                </Link>
                <Link
                  href="/counselling/profile"
                  className={cn(buttonVariants({ size: "sm", variant: meListed ? "outline" : "primary" }))}
                >
                  <UserCog aria-hidden className="h-4 w-4" />
                  {meListed ? "Edit my profile" : "Set up my profile"}
                </Link>
              </div>
            </Card>
          )}
          {can(ctx, "counselling.read") && (
            <Link href="/counselling/cases" className="group block">
              <Card className="h-full p-4 transition-colors group-hover:border-primary/40">
                <p className="flex items-center gap-2 font-medium group-hover:underline">
                  <FolderLock aria-hidden className="h-4 w-4" />
                  Pastoral case files
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Confidential records kept by the pastorate. Separate from members&apos; private chats.
                </p>
              </Card>
            </Link>
          )}
        </div>
      )}

      {mine.length > 0 && (
        <section className="mb-8" aria-labelledby="my-conversations">
          <h2 id="my-conversations" className="mb-3 text-base font-semibold">
            Your conversations
          </h2>
          <ConversationList items={mine} />
        </section>
      )}

      <section aria-labelledby="choose" className="mb-8">
        <h2 id="choose" className="text-base font-semibold">
          Choose a counsellor
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Read about each counsellor and pick the one you&apos;re most comfortable with.
        </p>

        {areasInUse.length > 1 && (
          <nav aria-label="Filter by area" className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/counselling"
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                !filter ? "border-primary bg-primary/10 font-medium text-primary" : "hover:border-primary/40",
              )}
            >
              All
            </Link>
            {areasInUse.map((a) => (
              <Link
                key={a}
                href={`/counselling?area=${encodeURIComponent(a)}`}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm",
                  filter === a ? "border-primary bg-primary/10 font-medium text-primary" : "hover:border-primary/40",
                )}
              >
                {a}
              </Link>
            ))}
          </nav>
        )}

        <div className="mt-4">
          {shown.length === 0 ? (
            <EmptyState
              title={filter ? "No counsellors for this area yet" : "No counsellors are listed yet"}
              description={
                filter
                  ? "Try another area, or choose any counsellor — they can point you to the right person."
                  : "In the meantime, please speak to the Presiding Elder or any church leader after service."
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((c) => (
                <li key={c.profileId}>
                  <CounsellorCard counsellor={c} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Card className="grid gap-4 p-5 text-sm sm:grid-cols-3">
        <div className="flex gap-3">
          <Lock aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p>
            <span className="font-medium">Private.</span> Only you and the counsellor you choose can read
            your conversation — not church administrators or other leaders.
          </p>
        </div>
        <div className="flex gap-3">
          <EyeOff aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p>
            <span className="font-medium">Anonymous if you like.</span> Choose &ldquo;Stay anonymous&rdquo;
            and the counsellor won&apos;t see your name, photo or number.
          </p>
        </div>
        <div className="flex gap-3">
          <PhoneCall aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <p>
            <span className="font-medium">In an emergency</span>, if you or someone else is in danger, call{" "}
            <a href="tel:112" className="font-semibold underline underline-offset-4">
              112
            </a>{" "}
            now.
          </p>
        </div>
      </Card>
    </div>
  );
}
