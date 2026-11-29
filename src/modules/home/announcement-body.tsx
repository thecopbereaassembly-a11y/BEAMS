import { cn } from "@/lib/utils";

/** "2026-11-29" → "Sun 29 Nov 2026" (dates are calendar days; no timezone shift). */
export function formatDay(isoDate: string, withYear = true): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/**
 * Announcement text as plain paragraphs. Rendered as text (never HTML), so a
 * pasted script or tag shows up harmlessly as characters.
 */
export function AnnouncementBody({
  text,
  className,
  clamp = false,
}: {
  text: string;
  className?: string;
  clamp?: boolean;
}) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div
      className={cn(
        "space-y-2 text-sm leading-relaxed text-foreground/90",
        clamp && "line-clamp-3",
        className,
      )}
    >
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line break-words">
          {p}
        </p>
      ))}
    </div>
  );
}
