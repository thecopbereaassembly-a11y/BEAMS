import Image from "next/image";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .replace(/^Anonymous.*/, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** A round photo, or initials, or a plain person icon for anonymous members. */
export function PersonAvatar({
  name,
  url,
  size = 48,
  className,
}: {
  name: string;
  url: string | null;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (url) {
    return (
      <Image
        src={url}
        alt=""
        width={size}
        height={size}
        unoptimized
        style={style}
        className={cn("shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  const text = initials(name);
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary",
        className,
      )}
    >
      {text ? (
        <span style={{ fontSize: Math.round(size * 0.36) }}>{text}</span>
      ) : (
        <UserRound className="h-1/2 w-1/2" strokeWidth={1.75} />
      )}
    </span>
  );
}
