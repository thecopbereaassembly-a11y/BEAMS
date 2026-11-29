import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { Card, Badge, PageHeader, Alert } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { ghs } from "@/modules/finance/finance.constants";
import {
  GENDER_LABELS,
  MARITAL_LABELS,
} from "@/modules/membership/schemas/member.schema";
import { PhotoUploader } from "@/modules/membership/components/photo-uploader";
import { photoUrl } from "@/modules/membership/services/member-photo.service";

export const metadata: Metadata = { title: "My profile" };

/**
 * Member self-service (O-2, docs/09 §4).
 *
 * Notice what is NOT here: no permission checks for the member's own data. The
 * self-scope RLS policies from 91_member_self_scope.sql already restrict every
 * query below to rows belonging to this member — a member without member.read
 * simply cannot select anyone else's row, so the same query is safe for
 * everyone. Staff see their own record here too.
 */
export default async function MyProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; welcome?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const sp = await searchParams;
  const saved = sp.welcome ? "welcome" : sp.saved ? "saved" : null;

  if (!ctx.memberId) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="My profile" />
        <Alert>
          Your login is not linked to a member record yet. Ask the church office
          to link it so you can see your own details here.
        </Alert>
      </div>
    );
  }

  const supabase = await createClient();

  const [
    { data: member },
    { data: giving },
    { data: attendance },
    { data: prayers },
  ] = await Promise.all([
    supabase.from("member").select("*").eq("id", ctx.memberId).maybeSingle(),
    // Self-scope RLS: returns only this member's contributions.
    supabase
      .from("contribution")
      .select("amount, contributed_on, channel")
      .eq("member_id", ctx.memberId)
      .is("deleted_at", null)
      .order("contributed_on", { ascending: false })
      .limit(12),
    supabase
      .from("attendance_record")
      .select("status, session_id")
      .eq("member_id", ctx.memberId)
      .limit(20),
    supabase
      .from("prayer_request")
      .select("id, title, body, status, is_answered, created_at")
      .eq("member_id", ctx.memberId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (!member) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="My profile" />
        <Alert>
          We could not load your record. Please contact the church office.
        </Alert>
      </div>
    );
  }

  // Roles asked for at sign-up (RLS: own rows only).
  const { data: pendingRequests } = await supabase
    .from("role_request")
    .select("role_id")
    .eq("app_user_id", ctx.userId)
    .eq("status", "pending");
  const pendingRoleIds = (pendingRequests ?? []).map((r) => r.role_id);
  const { data: pendingRoles } = pendingRoleIds.length
    ? await supabase.from("role").select("name").in("id", pendingRoleIds)
    : { data: [] as { name: string }[] };
  const pendingRoleNames = (pendingRoles ?? []).map((r) => r.name);

  const givingTotal = (giving ?? []).reduce(
    (sum, g) => sum + Number(g.amount),
    0,
  );
  const attended = (attendance ?? []).filter(
    (a) => a.status === "present" || a.status === "late",
  ).length;

  const name = `${member.preferred_name?.trim() || member.first_name} ${member.last_name}`;
  const avatar = await photoUrl(member.photo_path);
  const dateGB = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Accra" })
      : "—";
  const phone = member.primary_phone?.startsWith("+233")
    ? `0${member.primary_phone.slice(4)}`
    : member.primary_phone;
  const details: [string, string][] = [
    ["Gender", member.gender ? GENDER_LABELS[member.gender] : "—"],
    ["Date of birth", dateGB(member.date_of_birth)],
    [
      "Marital status",
      member.marital_status ? MARITAL_LABELS[member.marital_status] : "—",
    ],
    ["Phone", phone ?? "—"],
    ["Email", member.primary_email ?? "—"],
    ["Address", member.residential_address ?? "—"],
    ["Landmark", member.landmark ?? "—"],
    ["Member since", dateGB(member.joined_on)],
  ];

  return (
    <div className="mx-auto max-w-3xl">
      {saved && (
        <div className="mb-4">
          <Alert tone="success">
            {saved === "welcome"
              ? "Thank you — your profile is complete. Welcome to BEAMS!"
              : "Your changes have been saved."}
          </Alert>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <PhotoUploader
          memberId={member.id}
          name={name}
          photoUrl={avatar}
          canEdit={false}
          size={72}
        />
        <div className="min-w-0 flex-1">
          <PageHeader
            title={name}
            description="Your own record. Only you and church officers can see this."
            actions={
              <Link
                href="/my/edit"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Edit my profile
              </Link>
            }
          />
        </div>
      </div>

      {pendingRoleNames.length > 0 && (
        <div className="mb-5">
          <Alert tone="warning">
            Waiting for the church office to approve:{" "}
            <strong>{pendingRoleNames.join(", ")}</strong>. You have Member
            access until then.
          </Alert>
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        <Badge tone="success">{member.current_status.replace(/_/g, " ")}</Badge>
        {member.is_water_baptized && (
          <Badge tone="primary">Water baptized</Badge>
        )}
        {member.is_holy_spirit_baptized && (
          <Badge tone="primary">Holy Spirit</Badge>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">My details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {details.map(([label, value], i) => (
              <div
                key={label}
                className={`flex justify-between gap-3 ${i < details.length - 1 ? "border-b pb-1.5" : ""}`}
              >
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            Something wrong?{" "}
            <Link href="/my/edit" className="underline underline-offset-4">
              Edit your profile
            </Link>
            . Membership status and &ldquo;member since&rdquo; are kept by the
            church office.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">My giving</h2>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {ghs(givingTotal)}
          </p>
          <p className="text-xs text-muted-foreground">
            Across your last {(giving ?? []).length} recorded gift
            {(giving ?? []).length === 1 ? "" : "s"}
          </p>
          {(giving ?? []).length > 0 && (
            <ul className="mt-3 divide-y text-sm">
              {(giving ?? []).slice(0, 5).map((g, i) => (
                <li key={i} className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">
                    {new Date(g.contributed_on).toLocaleDateString("en-GB", {
                      timeZone: "Africa/Accra",
                    })}
                  </span>
                  <span className="tabular-nums">{ghs(g.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">My attendance</h2>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{attended}</p>
          <p className="text-xs text-muted-foreground">
            Services attended out of the last {(attendance ?? []).length}{" "}
            recorded
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">My prayer requests</h2>
          {(prayers ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              None yet.{" "}
              <Link href="/prayer-requests" className="underline">
                Submit one
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 divide-y text-sm">
              {(prayers ?? []).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <span className="truncate">
                    {p.title || p.body.slice(0, 40)}
                  </span>
                  {p.is_answered ? (
                    <Badge tone="success">Answered</Badge>
                  ) : (
                    <Badge tone="primary">Praying</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
