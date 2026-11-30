import Image from "next/image";
import Link from "next/link";
import { NAV_SECTIONS, type NavSection } from "@/config/navigation";
import { can, type AuthContext } from "@/shared/rbac/can";
import { NavLinks } from "./nav-links";

/**
 * Sections with no visible items disappear entirely, so a Home Cell Leader
 * simply never sees "Finance". Used by both the sidebar and the mobile drawer.
 */
export function visibleNavSections(
  ctx: AuthContext,
  badges: Record<string, number> = {},
): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items
      .filter((item) => !item.permission || can(ctx, item.permission))
      .map((item) => (badges[item.href] ? { ...item, badge: badges[item.href] } : item)),
  })).filter((section) => section.items.length > 0);
}

/** Desktop/tablet-landscape sidebar. Phones use the drawer in MobileNav. */
export function AppSidebar({
  ctx,
  badges,
}: {
  ctx: AuthContext;
  badges?: Record<string, number>;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r bg-card/50 p-3 lg:block print:hidden"
    >
      <Link href="/dashboard" className="mb-5 flex items-center gap-2.5 px-2">
        <Image
          src="/logo.png"
          alt="Berea English Assembly"
          width={36}
          height={36}
          priority
          className="h-9 w-9"
        />
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">BEAMS</span>
          <span className="text-[10px] text-muted-foreground">
            Berea English Assembly
          </span>
        </span>
      </Link>

      <NavLinks sections={visibleNavSections(ctx, badges)} />
    </nav>
  );
}
