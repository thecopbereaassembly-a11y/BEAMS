import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import {
  Alert,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { DoorScanner } from "@/modules/attendance/components/door-scanner";
import {
  countPresent,
  listDoorSessions,
} from "@/modules/attendance/services/door.service";
import { formatDay } from "@/modules/home/announcement-body";

export const metadata: Metadata = { title: "Scan attendance" };

export default async function ScanAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!can(ctx, "attendance.write")) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Scan attendance" />
        <Alert>Only ushers and attendance officers can mark attendance.</Alert>
      </div>
    );
  }

  const { session: chosen } = await searchParams;
  const sessions = await listDoorSessions(ctx);
  const session =
    sessions.find((s) => s.id === chosen) ??
    (sessions.length === 1 ? sessions[0] : undefined);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader
          title="Scan attendance"
          description="Which service are you marking?"
        />
        {sessions.length === 0 ? (
          <EmptyState
            title="No service is open right now"
            description="Start today's service on the Attendance page, then come back here to scan cards."
            action={
              <Link
                href="/attendance"
                className={buttonVariants({ size: "sm" })}
              >
                Go to Attendance
              </Link>
            }
          />
        ) : (
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/attendance/scan?session=${s.id}`}
                  className="block"
                >
                  <Card className="flex min-h-14 items-center justify-between gap-3 p-4 hover:border-primary/50">
                    <span className="min-w-0">
                      <span className="block break-words font-medium">
                        {s.label}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatDay(s.serviceDate)}
                      </span>
                    </span>
                    <span aria-hidden className="text-primary">
                      →
                    </span>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Scan attendance"
        description={`${session.label} · ${formatDay(session.serviceDate)}`}
        actions={
          sessions.length > 1 ? (
            <Link
              href="/attendance/scan"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Change service
            </Link>
          ) : null
        }
      />
      <DoorScanner
        sessionId={session.id}
        initialCount={await countPresent(session.id)}
      />
    </div>
  );
}
