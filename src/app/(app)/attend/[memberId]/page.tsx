import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { Alert, Card, PageHeader } from "@/components/ui/primitives";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  getDoorMember,
  listDoorSessions,
  presentAt,
} from "@/modules/attendance/services/door.service";
import { markPresentAction } from "@/modules/attendance/actions/door.actions";
import { formatDay } from "@/modules/home/announcement-body";

export const metadata: Metadata = { title: "Mark attendance" };

/**
 * Where a membership card's QR code points. Ushers who scan with their phone's
 * ordinary camera land here and mark the person with one tap. (The in-app
 * scanner at /attendance/scan does the same without opening this page.)
 */
export default async function AttendFromCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ memberId: string }>;
  searchParams: Promise<{ done?: string; error?: string }>;
}) {
  const [{ memberId }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=/attend/${memberId}`);

  if (!can(ctx, "attendance.write")) {
    if (ctx.memberId === memberId) redirect("/my/card");
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Membership card" />
        <Alert>
          This is a BEAMS membership card. Only ushers can mark attendance with
          it.
        </Alert>
      </div>
    );
  }

  const member = await getDoorMember(ctx, memberId);
  if (!member) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Mark attendance" />
        <Alert>This card isn&apos;t for a member of this assembly.</Alert>
      </div>
    );
  }

  const sessions = await listDoorSessions(ctx);
  const marks = await Promise.all(
    sessions.map((s) => presentAt(s.id, memberId)),
  );

  async function mark(formData: FormData) {
    "use server";
    const sessionId = String(formData.get("sessionId") ?? "");
    const res = await markPresentAction(sessionId, memberId);
    redirect(
      res.ok
        ? `/attend/${memberId}?done=${res.outcome}`
        : `/attend/${memberId}?error=${encodeURIComponent(res.error)}`,
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Mark attendance" />

      {sp.done && (
        <div className="mb-4">
          <Alert tone="success">
            {sp.done === "marked"
              ? `${member.name} is marked present.`
              : `${member.name} was already marked present.`}
          </Alert>
        </div>
      )}
      {sp.error && (
        <div className="mb-4">
          <Alert>{sp.error}</Alert>
        </div>
      )}

      <Card className="mb-5 flex items-center gap-4 p-4">
        {member.photoUrl ? (
          <Image
            src={member.photoUrl}
            alt=""
            width={72}
            height={72}
            unoptimized
            className="h-[72px] w-[72px] shrink-0 rounded-full object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <p className="break-words text-lg font-semibold">{member.name}</p>
          <p className="font-mono text-sm text-muted-foreground">
            {member.memberNo ?? "No member number yet"}
          </p>
        </div>
      </Card>

      {sessions.length === 0 ? (
        <Alert tone="warning">
          No service is open right now.{" "}
          <Link href="/attendance" className="underline underline-offset-4">
            Start today&apos;s service
          </Link>{" "}
          first.
        </Alert>
      ) : (
        <ul className="space-y-2">
          {sessions.map((s, i) => (
            <li key={s.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <span className="min-w-0">
                  <span className="block break-words font-medium">
                    {s.label}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatDay(s.serviceDate)}
                  </span>
                </span>
                {marks[i] !== null ? (
                  <span className="text-sm font-medium text-success">
                    ✓ Present
                  </span>
                ) : (
                  <form action={mark}>
                    <input type="hidden" name="sessionId" value={s.id} />
                    <Button type="submit">Mark present</Button>
                  </form>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 text-center">
        <Link
          href="/attendance/scan"
          className={buttonVariants({ variant: "outline" })}
        >
          Open the card scanner
        </Link>
      </div>
    </div>
  );
}
