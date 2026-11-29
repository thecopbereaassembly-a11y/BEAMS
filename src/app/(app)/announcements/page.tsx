import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/primitives";
import { Button, buttonVariants } from "@/components/ui/button";
import { AnnouncementForm } from "@/modules/announcements/announcement-form";
import { deleteAnnouncementAction } from "@/modules/announcements/announcement.actions";
import {
  getAnnouncement,
  listAllAnnouncements,
  listLiveAnnouncements,
} from "@/modules/announcements/announcement.service";
import {
  accraToday,
  isLive,
} from "@/modules/announcements/announcement.schema";
import { AnnouncementBody, formatDay } from "@/modules/home/announcement-body";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const sp = await searchParams;
  const canManage = can(ctx, "communication.write");
  const today = accraToday();

  const [announcements, editing] = await Promise.all([
    canManage ? listAllAnnouncements(ctx) : listLiveAnnouncements(ctx, 100),
    canManage && sp.edit ? getAnnouncement(ctx, sp.edit) : null,
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Announcements"
        description={
          canManage
            ? "Post notices for the whole assembly. They appear on everyone's home page."
            : "The latest notices from the church office."
        }
      />

      {(sp.saved || sp.deleted) && (
        <div className="mb-4">
          <Alert tone="success">
            {sp.deleted ? "Announcement deleted." : "Announcement saved."}
          </Alert>
        </div>
      )}

      {canManage && (
        <Card className="mb-6 p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold">
            {editing ? "Edit announcement" : "New announcement"}
          </h2>
          <AnnouncementForm
            key={editing?.id ?? "new"}
            announcement={editing ?? undefined}
            today={today}
          />
        </Card>
      )}

      {announcements.length === 0 ? (
        <EmptyState
          title="No announcements right now"
          description={
            canManage ? "Post the first one above." : "Check back soon."
          }
        />
      ) : (
        <ul className="space-y-3">
          {announcements.map((a) => {
            const live = isLive(a, today);
            const scheduled = a.starts_on > today;
            return (
              <li key={a.id}>
                <Card
                  className={`p-4 sm:p-5 ${a.is_pinned ? "border-primary/40" : ""}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-semibold">
                      {a.title}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {a.is_pinned && <Badge tone="primary">Pinned</Badge>}
                      {canManage &&
                        (live ? (
                          <Badge tone="success">Showing</Badge>
                        ) : scheduled ? (
                          <Badge tone="warning">
                            From {formatDay(a.starts_on)}
                          </Badge>
                        ) : (
                          <Badge>Ended</Badge>
                        ))}
                    </div>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDay(a.starts_on)}
                    {a.ends_on ? ` – ${formatDay(a.ends_on)}` : ""}
                  </p>
                  <AnnouncementBody text={a.body} className="mt-3" />
                  {canManage && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                      <Link
                        href={`/announcements?edit=${a.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Edit
                      </Link>
                      <form action={deleteAnnouncementAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <Button type="submit" variant="ghost" size="sm">
                          Delete
                        </Button>
                      </form>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
