"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavSection } from "@/config/navigation";

/** Is `href` the current page, or a page inside it (e.g. /members/123)? */
const isActive = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

/**
 * The permission-filtered menu, shared by the desktop sidebar and the mobile
 * drawer. Highlights the page you're on.
 */
export function NavLinks({
  sections,
  onNavigate,
  large = false,
}: {
  sections: NavSection[];
  onNavigate?: () => void;
  /** Bigger tap targets for the touch-screen drawer. */
  large?: boolean;
}) {
  const pathname = usePathname();

  return (
    <>
      {sections.map((section) => (
        <div key={section.title} className="mb-5">
          <p className="px-2 pb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {section.title}
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  {item.planned ? (
                    <span
                      className={cn(
                        "flex cursor-not-allowed items-center justify-between rounded-md px-2 text-sm text-muted-foreground/60",
                        large ? "py-2.5" : "py-1.5",
                      )}
                      title="Coming soon"
                    >
                      {item.label}
                      <span className="text-[10px] uppercase tracking-wide">
                        soon
                      </span>
                    </span>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md px-2 text-sm transition-colors",
                        large ? "py-2.5 text-base" : "py-1.5",
                        active
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-foreground/80 hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {item.label}
                      {item.badge ? (
                        <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs font-semibold leading-5 text-primary-foreground">
                          <span className="sr-only">, </span>
                          {item.badge > 99 ? "99+" : item.badge}
                          <span className="sr-only"> unread</span>
                        </span>
                      ) : null}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
