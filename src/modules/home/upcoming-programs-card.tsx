import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import type { UpcomingProgram } from "./upcoming.service";

const TZ = "Africa/Accra";

function dateParts(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric" }),
    month: d.toLocaleDateString("en-GB", { timeZone: TZ, month: "short" }),
    weekday: d.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long" }),
    time: d.toLocaleTimeString("en-GB", {
      timeZone: TZ,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }),
  };
}

export function UpcomingProgramsCard({
  programs,
  canOpenEvents,
}: {
  programs: UpcomingProgram[];
  canOpenEvents: boolean;
}) {
  return (
    <Card className="flex h-full flex-col p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold">
        <CalendarDays aria-hidden className="h-4 w-4 text-primary" />
        Upcoming programmes
      </h2>

      {programs.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Nothing scheduled yet.
        </p>
      ) : (
        <ul className="mt-3 flex-1 space-y-3">
          {programs.map((p) => {
            const d = dateParts(p.starts_at);
            const body = (
              <div className="flex items-start gap-3">
                <div className="flex w-12 shrink-0 flex-col items-center rounded-md border bg-muted/40 py-1 text-center leading-tight">
                  <span className="text-[10px] font-semibold uppercase text-primary">
                    {d.month}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {d.day}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="break-words font-medium leading-snug">
                    {p.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {d.weekday}
                    {p.is_all_day ? " · all day" : ` · ${d.time}`}
                  </p>
                  {p.location && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin aria-hidden className="h-3 w-3 shrink-0" />
                      <span className="truncate">{p.location}</span>
                    </p>
                  )}
                </div>
              </div>
            );
            return (
              <li key={p.id}>
                {canOpenEvents ? (
                  <Link
                    href={`/events/${p.id}`}
                    className="-mx-2 block rounded-md px-2 py-1 hover:bg-muted"
                  >
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canOpenEvents && (
        <Link
          href="/events"
          className="mt-4 inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
        >
          Full calendar →
        </Link>
      )}
    </Card>
  );
}
