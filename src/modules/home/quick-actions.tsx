import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CalendarDays,
  HandCoins,
  HeartHandshake,
  Megaphone,
  MessageCircle,
  MessageSquareHeart,
  QrCode,
  ScanLine,
  UserRound,
} from "lucide-react";
import { can, type AuthContext } from "@/shared/rbac/can";

interface Action {
  label: string;
  href: string;
  icon: LucideIcon;
  tone: "primary" | "success" | "info" | "gold";
  external?: boolean;
  highlight?: boolean;
  badge?: number;
}

/** Big, thumb-friendly shortcuts at the top of Home. Only shows what the person can use. */
export function QuickActions({
  ctx,
  whatsappUrl,
  givingEnabled,
  counsellingUnread = 0,
}: {
  ctx: AuthContext;
  whatsappUrl: string | null;
  givingEnabled: boolean;
  counsellingUnread?: number;
}) {
  const actions: Action[] = [
    givingEnabled && {
      label: "Give online",
      href: "/give",
      icon: HandCoins,
      tone: "gold",
      highlight: true,
    },
    can(ctx, "attendance.write") && {
      label: "Scan attendance",
      href: "/attendance/scan",
      icon: ScanLine,
      tone: "success",
      highlight: true,
    },
    ctx.memberId && {
      label: "Member ID",
      href: "/my/card",
      icon: QrCode,
      tone: "primary",
    },
    can(ctx, "event.read") && {
      label: "Events",
      href: "/events",
      icon: CalendarDays,
      tone: "info",
    },
    can(ctx, "prayer.read") && {
      label: "Prayer",
      href: "/prayer-requests",
      icon: HeartHandshake,
      tone: "success",
    },
    {
      label: "Counselling",
      href: "/counselling",
      icon: MessageSquareHeart,
      tone: "primary",
      badge: counsellingUnread,
    },
    { label: "Read Bible", href: "/bible", icon: BookOpen, tone: "gold" },
    // Soft hyphen: wraps as "Announce-ments" on the narrowest phones.
    {
      label: "Announce­ments",
      href: "/announcements",
      icon: Megaphone,
      tone: "info",
    },
    { label: "My profile", href: "/my", icon: UserRound, tone: "primary" },
    whatsappUrl && {
      label: "WhatsApp group",
      href: whatsappUrl,
      icon: MessageCircle,
      tone: "success",
      external: true,
    },
  ].filter(Boolean) as Action[];

  return (
    <nav
      aria-label="Quick actions"
      className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5"
    >
      {actions.map((a) => {
        const Icon = a.icon;
        const iconTone = {
          primary: "bg-primary/10 text-primary",
          success: "bg-success/10 text-success",
          info: "bg-info/10 text-info",
          gold: "bg-accent/30 text-accent-foreground",
        }[a.tone];
        const className = `relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-card p-2 text-center text-[13px] font-medium transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/5 hover:shadow-sm sm:p-3 sm:text-sm ${
          a.highlight ? "border-primary/30" : ""
        } ${a.label === "WhatsApp group" ? "text-[#128C7E] dark:text-[#25D366]" : ""}`;
        const body = (
          <>
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${iconTone}`}>
              <Icon aria-hidden className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            {a.badge ? (
              <span className="absolute right-2 top-2 min-w-5 rounded-full bg-primary px-1.5 text-center text-xs font-semibold leading-5 text-primary-foreground">
                {a.badge > 99 ? "99+" : a.badge}
                <span className="sr-only"> new</span>
              </span>
            ) : null}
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
