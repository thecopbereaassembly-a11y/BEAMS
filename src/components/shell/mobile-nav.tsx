"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { NavSection } from "@/config/navigation";
import { NavLinks } from "./nav-links";

/**
 * Phone & portrait-tablet menu: a hamburger button in the top bar that opens a
 * slide-in drawer with the same permission-filtered links as the sidebar.
 * Closes on link tap, backdrop tap, Escape, or any route change.
 */
export function MobileNav({
  sections,
  userName,
  signOut,
}: {
  sections: NavSection[];
  userName: string;
  signOut: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const unread = sections.some((s) => s.items.some((i) => i.badge));
  const pathname = usePathname();
  const closeButton = useRef<HTMLButtonElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);

  // Close whenever the page changes.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // stop the page scrolling behind the drawer
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const opener = openButton.current;
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={openButton}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? "Open menu (new messages)" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="relative -ml-1 flex h-10 w-10 items-center justify-center rounded-md hover:bg-muted lg:hidden"
      >
        <Menu aria-hidden className="h-5 w-5" />
        {unread && (
          <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-card" />
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50 animate-in fade-in-0"
          />
          <nav
            id="mobile-menu"
            aria-label="Main navigation"
            className="absolute inset-y-0 left-0 flex w-[85vw] max-w-xs flex-col bg-card shadow-xl animate-in slide-in-from-left duration-200"
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <span className="flex items-center gap-2.5">
                <Image
                  src="/logo.png"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8"
                />
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-semibold">BEAMS</span>
                  <span className="text-[10px] text-muted-foreground">
                    Berea English Assembly
                  </span>
                </span>
              </span>
              <button
                ref={closeButton}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-muted"
              >
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-3">
              <NavLinks
                sections={sections}
                onNavigate={() => setOpen(false)}
                large
              />
            </div>

            <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <p className="truncate px-2 pb-2 text-sm text-muted-foreground">
                Signed in as{" "}
                <span className="font-medium text-foreground">{userName}</span>
              </p>
              <form action={signOut}>
                <button
                  type="submit"
                  className="h-11 w-full rounded-md border text-sm font-medium hover:bg-muted"
                >
                  Sign out
                </button>
              </form>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
