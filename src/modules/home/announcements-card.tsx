import Link from "next/link";
import { Megaphone } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import type { Announcement } from "@/modules/announcements/announcement.service";
import { AnnouncementBody, formatDay } from "./announcement-body";

export function AnnouncementsCard({
  announcements,
  canManage,
}: {
  announcements: Announcement[];
  canManage: boolean;
}) {
  const shown = announcements.slice(0, 3);
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <Megaphone aria-hidden className="h-4 w-4 text-primary" />
          Announcement corner
        </h2>
        {canManage && (
          <Link
            href="/announcements"
            className="text-xs font-medium text-primary hover:underline"
          >
            + Post
          </Link>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No announcements right now.
        </p>
      ) : (
        <ul className="mt-3 flex-1 divide-y">
          {shown.map((a) => (
            <li key={a.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 break-words font-medium">{a.title}</p>
                {a.is_pinned && <Badge tone="primary">Pinned</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                {formatDay(a.starts_on, false)}
              </p>
              <AnnouncementBody text={a.body} clamp className="mt-1" />
            </li>
          ))}
        </ul>
      )}

      {announcements.length > 0 && (
        <Link
          href="/announcements"
          className="mt-4 inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
        >
          {announcements.length > shown.length
            ? `See all ${announcements.length} →`
            : "Read in full →"}
        </Link>
      )}
    </Card>
  );
}
