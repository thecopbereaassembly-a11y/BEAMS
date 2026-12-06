import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { Card, Badge, Alert } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  Home,
  Layers,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getDashboardData } from "@/modules/dashboard/services/dashboard.service";
import {
  AttendanceChart,
  GrowthChart,
} from "@/modules/dashboard/components/lazy-charts";
import { createClient } from "@/lib/supabase/server";
import { getVerseOfTheDay } from "@/modules/bible/bible.service";
import { listLiveAnnouncements } from "@/modules/announcements/announcement.service";
import { listUpcomingPrograms } from "@/modules/home/upcoming.service";
import { VerseOfTheDayCard } from "@/modules/home/verse-of-the-day-card";
import { AnnouncementsCard } from "@/modules/home/announcements-card";
import { UpcomingProgramsCard } from "@/modules/home/upcoming-programs-card";
import { QuickActions } from "@/modules/home/quick-actions";
import { getWhatsAppGroupUrl } from "@/modules/home/community.service";
import { isGivingEnabled } from "@/modules/giving/paystack";
import { unreadCounsellingCount } from "@/modules/counselling/counselling.service";

export const metadata: Metadata = { title: "Dashboard" };

function Stat({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  icon: LucideIcon;
  tone: "primary" | "success" | "info" | "gold";
}) {
  const tones = {
    primary: {
      border: "border-l-primary",
      icon: "bg-primary/10 text-primary",
    },
    success: {
      border: "border-l-success",
      icon: "bg-success/10 text-success",
    },
    info: {
      border: "border-l-info",
      icon: "bg-info/10 text-info",
    },
    gold: {
      border: "border-l-accent",
      icon: "bg-accent/30 text-accent-foreground",
    },
  } as const;
  const color = tones[tone];

  const body = (
    <Card
      className={`h-full border-l-2 ${color.border} p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${color.icon}`}>
          <Icon aria-hidden className="h-5 w-5" strokeWidth={1.8} />
        </span>
      </div>
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  ) : (
    body
  );
}

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const supabase = await createClient();
  const [data, verse, announcements, programs, whatsappUrl, { data: me }, counsellingUnread] =
    await Promise.all([
      getDashboardData(ctx),
      getVerseOfTheDay(),
      listLiveAnnouncements(ctx, 10),
      listUpcomingPrograms(ctx, 5),
      getWhatsAppGroupUrl(ctx.assemblyId),
      supabase
        .from("app_user")
        .select("full_name")
        .eq("id", ctx.userId)
        .maybeSingle(),
      unreadCounsellingCount(ctx),
    ]);
  const firstName = me?.full_name?.split(/\s+/)[0] ?? "there";
  const hour = Number(
    new Date().toLocaleString("en-GB", {
      timeZone: "Africa/Accra",
      hour: "numeric",
      hour12: false,
    }),
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todayLabel = new Date().toLocaleDateString("en-GB", {
    timeZone: "Africa/Accra",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const attentionItems = [
    data.unassignedMembers > 0 && {
      text: `${data.unassignedMembers} member${data.unassignedMembers === 1 ? "" : "s"} not assigned to a home cell`,
      href: "/members",
    },
    data.cellsWithoutRecentReport > 0 && {
      text: `${data.cellsWithoutRecentReport} cell${data.cellsWithoutRecentReport === 1 ? "" : "s"} without a report in the last 14 days`,
      href: "/home-cells",
    },
  ].filter(Boolean) as { text: string; href: string }[];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="relative mb-5 overflow-hidden rounded-xl border border-primary/15 bg-gradient-to-r from-primary/10 via-card to-info/10 px-4 py-5 sm:px-6 sm:py-6">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-accent/20 blur-3xl"
        />
        <div className="relative">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-card/70 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" />
            Assembly overview
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays aria-hidden className="h-4 w-4 text-primary/80" />
            {todayLabel}
          </p>
        </div>
      </div>

      <div className="mb-5">
        <QuickActions
          ctx={ctx}
          whatsappUrl={whatsappUrl}
          givingEnabled={isGivingEnabled()}
          counsellingUnread={counsellingUnread}
        />
      </div>

      {/* For everyone: today's word, notices and what's coming up */}
      <div className="mb-5 grid gap-4 sm:gap-5 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <VerseOfTheDayCard verse={verse} />
        </div>
        <AnnouncementsCard
          announcements={announcements}
          canManage={can(ctx, "communication.write")}
        />
        <UpcomingProgramsCard
          programs={programs}
          canOpenEvents={can(ctx, "event.read")}
        />
      </div>

      {!ctx.assemblyId && (
        <div className="mb-5">
          <Alert>
            Your account is not linked to an assembly. Ask an administrator to
            assign you a role.
          </Alert>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {can(ctx, "member.read") && (
          <Stat
            label="Members"
            value={data.memberTotal}
            hint={
              data.newThisMonth > 0
                ? `+${data.newThisMonth} this month`
                : "No new this month"
            }
            href="/members"
            icon={Users}
            tone="primary"
          />
        )}
        {can(ctx, "attendance.read") && (
          <Stat
            label="Avg. attendance"
            value={data.avgAttendance}
            hint={
              data.lastAttendance !== null
                ? `Last service: ${data.lastAttendance}`
                : "No sessions yet"
            }
            href="/attendance"
            icon={Activity}
            tone="success"
          />
        )}
        {can(ctx, "homecell.read") && (
          <Stat
            label="Home cells"
            value={data.cellTotal}
            href="/home-cells"
            icon={Home}
            tone="info"
          />
        )}
        {can(ctx, "ministry.read") && (
          <Stat
            label="Ministries & departments"
            value={data.ministryTotal}
            href="/ministries"
            icon={Layers}
            tone="gold"
          />
        )}
      </div>

      {/* Needs attention */}
      {attentionItems.length > 0 && (
        <Card className="mt-5 border-warning/25 bg-warning/5 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle aria-hidden className="h-4 w-4 text-warning" />
            Needs attention
          </h2>
          <ul className="mt-2 space-y-1.5">
            {attentionItems.map((item) => (
              <li key={item.text} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning"
                />
                <Link href={item.href} className="hover:underline">
                  {item.text}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Charts */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {can(ctx, "attendance.read") && (
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Activity aria-hidden className="h-4 w-4 text-success" />
              Attendance trend
            </h2>
            <p className="mb-2 text-xs text-muted-foreground">
              Last 8 services
            </p>
            <AttendanceChart data={data.attendanceTrend} />
          </Card>
        )}
        {can(ctx, "member.read") && (
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <TrendingUp aria-hidden className="h-4 w-4 text-info" />
              Membership growth
            </h2>
            <p className="mb-2 text-xs text-muted-foreground">Last 6 months</p>
            <GrowthChart data={data.growth} />
          </Card>
        )}
      </div>

      {/* Birthdays & anniversaries */}
      {can(ctx, "member.read") && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Birthdays this month 🎂</h2>
            {data.birthdaysThisMonth.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                None this month.
              </p>
            ) : (
              <ul className="mt-3 divide-y text-sm">
                {data.birthdaysThisMonth.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <Link href={`/members/${b.id}`} className="hover:underline">
                      {b.name}
                    </Link>
                    {b.isToday ? (
                      <Badge tone="success">Today</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {b.day}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">
              Anniversaries this month 💍
            </h2>
            {data.anniversariesThisMonth.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                None this month.
              </p>
            ) : (
              <ul className="mt-3 divide-y text-sm">
                {data.anniversariesThisMonth.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <Link href={`/members/${a.id}`} className="hover:underline">
                      {a.name}
                    </Link>
                    {a.isToday ? (
                      <Badge tone="success">Today</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {a.day}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Quick actions */}
      <Card className="mt-5 p-5">
        <h2 className="text-sm font-semibold">Quick actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {can(ctx, "attendance.write") && (
            <Link href="/attendance" className={buttonVariants({ size: "sm" })}>
              Take attendance
            </Link>
          )}
          {can(ctx, "member.write") && (
            <Link
              href="/members/new"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Add member
            </Link>
          )}
          {can(ctx, "homecell.write") && (
            <Link
              href="/home-cells"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Cell reports
            </Link>
          )}
          {can(ctx, "report.read") && (
            <Link
              href="/reports"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Run a report
            </Link>
          )}
        </div>
      </Card>
    </div>
  );
}
