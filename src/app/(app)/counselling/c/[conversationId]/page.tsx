import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EyeOff, Phone, UserRound } from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { Badge } from "@/components/ui/primitives";
import { getConversation } from "@/modules/counselling/counselling.service";
import { ChatThread } from "@/modules/counselling/components/chat-thread";
import { PersonAvatar } from "@/modules/counselling/components/person-avatar";

export const metadata: Metadata = { title: "Counselling conversation" };

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/counselling/c/${conversationId}`);

  // Anyone but the two participants gets a plain 404.
  const conv = await getConversation(ctx, conversationId);
  if (!conv) notFound();

  const asMember = conv.viewer === "member";
  const started = new Date(conv.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Accra",
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={asMember ? "/counselling" : "/counselling/inbox"}
        className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        {asMember ? "← Counselling" : "← My inbox"}
      </Link>

      <header className="mb-4 flex items-start gap-3">
        <PersonAvatar name={conv.other.name} url={conv.other.photoUrl} size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-lg font-semibold leading-tight sm:text-xl">{conv.other.name}</h1>
          {conv.other.subtitle && <p className="text-sm text-muted-foreground">{conv.other.subtitle}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {asMember ? (
              conv.isAnonymous ? (
                <Badge tone="primary">
                  <EyeOff aria-hidden className="mr-1 inline h-3 w-3" />
                  You&apos;re anonymous
                </Badge>
              ) : (
                <Badge>
                  <UserRound aria-hidden className="mr-1 inline h-3 w-3" />
                  Your name is shown
                </Badge>
              )
            ) : null}
            {conv.topic && <Badge tone="neutral">{conv.topic}</Badge>}
            {conv.status === "closed" && <Badge>Ended</Badge>}
            <span className="text-xs text-muted-foreground">Started {started}</span>
          </div>
          {conv.other.phone && (
            <a
              href={`tel:${conv.other.phone.replace(/[^\d+]/g, "")}`}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <Phone aria-hidden className="h-4 w-4" />
              {conv.other.phone}
            </a>
          )}
        </div>
      </header>

      <ChatThread
        conversationId={conv.id}
        viewer={conv.viewer}
        otherName={conv.other.name}
        initialMessages={conv.messages}
        initialStatus={conv.status}
        canSend={conv.canSend}
      />

      <p className="mt-3 text-center text-xs text-muted-foreground">
        {asMember ? (
          <>
            Only you and {conv.other.name} can read this. In an emergency, call{" "}
            <a href="tel:112" className="font-semibold underline underline-offset-4">
              112
            </a>
            .
          </>
        ) : (
          <>
            Keep what&apos;s shared here confidential. If someone may be in danger, encourage them to call{" "}
            <a href="tel:112" className="font-semibold underline underline-offset-4">
              112
            </a>{" "}
            and involve the pastorate.
          </>
        )}
      </p>
    </div>
  );
}
