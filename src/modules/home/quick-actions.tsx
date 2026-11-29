import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CalendarDays,
  HandCoins,
  HeartHandshake,
  Megaphone,
  MessageCircle,
  QrCode,
  ScanLine,
  UserRound,
} from "lucide-react";
import { can, type AuthContext } from "@/shared/rbac/can";

interface Action {
  label: string;
  href: string;
  icon: LucideIcon;
  external?: boolean;
  highlight?: boolean;
}

/** Big, thumb-friendly shortcuts at the top of Home. Only shows what the person can use. */
export function QuickActions({
  ctx,
  whatsappUrl,
  givingEnabled,
}: {
  ctx: AuthContext;
  whatsappUrl: string | null;
  givingEnabled: boolean;
}) {
  const actions: Action[] = [
    givingEnabled && {
      label: "Give online",
      href: "/give",
      icon: HandCoins,
      highlight: true,
    },
    can(ctx, "attendance.write") && {
      label: "Scan attendance",
      href: "/attendance/scan",
      icon: ScanLine,
      highlight: true,
    },
    ctx.memberId && { label: "Member ID", href: "/my/card", icon: QrCode },
    can(ctx, "event.read") && {
      label: "Events",
      href: "/events",
      icon: CalendarDays,
    },
    can(ctx, "prayer.read") && {
      label: "Prayer",
      href: "/prayer-requests",
      icon: HeartHandshake,
    },
    { label: "Read Bible", href: "/bible", icon: BookOpen },
    // Soft hyphen: wraps as "Announce-ments" on the narrowest phones.
    { label: "Announce­ments", href: "/announcements", icon: Megaphone },
    { label: "My profile", href: "/my", icon: UserRound },
    whatsappUrl && {
      label: "WhatsApp group",
      href: whatsappUrl,
      icon: MessageCircle,
      external: true,
    },
  ].filter(Boolean) as Action[];

  return (
    <nav
      aria-label="Quick actions"
      className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-9"
    >
      {actions.map((a) => {
        const Icon = a.icon;
        const className = `flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-2 text-center text-[13px] font-medium sm:p-3 sm:text-sm transition-colors hover:border-primary/50 hover:bg-primary/5 ${
          a.highlight ? "border-primary/30" : ""
        } ${a.label === "WhatsApp group" ? "text-[#128C7E] dark:text-[#25D366]" : ""}`;
        const body = (
          <>
            <Icon aria-hidden className="h-6 w-6" strokeWidth={1.75} />
            <span className="max-w-full leading-tight [hyphens:manual] [overflow-wrap:anywhere]">
              {a.label}
            </span>
          </>
        );
        return a.external ? (
          <a
            key={a.label}
            href={a.href}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
          >
            {body}
          </a>
        ) : (
          <Link key={a.label} href={a.href} className={className}>
            {body}
          </Link>
        );
      })}
    </nav>
  );
}
