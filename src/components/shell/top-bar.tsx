import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";
import { MobileNav } from "./mobile-nav";
import { visibleNavSections } from "./app-sidebar";
import { signOut } from "@/modules/auth/actions/auth.actions";
import type { AuthContext } from "@/shared/rbac/can";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

export function TopBar({
  ctx,
  userName,
  assemblyName,
  avatarUrl = null,
  badges,
}: {
  ctx: AuthContext;
  userName: string;
  assemblyName: string;
  avatarUrl?: string | null;
  badges?: Record<string, number>;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-14 print:hidden shrink-0 items-center gap-2 border-b bg-card px-3 sm:gap-3 sm:px-4">
      <MobileNav
        sections={visibleNavSections(ctx, badges)}
        userName={userName}
        signOut={signOut}
      />

      <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
        <Image
          src="/logo.png"
          alt="Berea English Assembly"
          width={28}
          height={28}
          priority
          className="h-7 w-7 shrink-0"
        />
        <span className="text-base font-semibold tracking-tight">BEAMS</span>
        <span className="hidden truncate text-sm text-muted-foreground md:inline">
          · {assemblyName}
        </span>
      </Link>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <ThemeToggle />

        <Link
          href="/my"
          className="flex h-10 min-w-0 items-center gap-2 rounded-md border px-2 hover:bg-muted"
          title="My profile"
          aria-label="My profile"
        >
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={28}
              height={28}
              unoptimized
              className="h-7 w-7 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground"
            >
              {initials(userName)}
            </span>
          )}
          <span className="hidden max-w-[12rem] truncate text-sm sm:inline">
            {userName}
          </span>
          {ctx.roleKeys[0] && (
            <span className="hidden rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground xl:inline">
              {ctx.roleKeys[0].replace(/_/g, " ")}
            </span>
          )}
        </Link>

        {/* On phones and portrait tablets, Sign out lives in the menu drawer. */}
        <form action={signOut} className="hidden lg:block">
          <button
            type="submit"
            className="h-10 rounded-md border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
