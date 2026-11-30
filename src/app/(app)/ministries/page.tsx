import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { can } from "@/shared/rbac/can";
import { PageHeader, EmptyState, Alert, Badge, Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { asCategory, ministryListQuerySchema } from "@/modules/ministries/schemas/ministry.schema";
import { listMinistries } from "@/modules/ministries/services/ministry.service";

export const metadata: Metadata = { title: "Ministries & Departments" };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function MinistriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!can(ctx, "ministry.read")) {
    return <Alert>You do not have permission to view ministries and departments.</Alert>;
  }

  const raw = await searchParams;
  const query = ministryListQuerySchema.parse({ q: raw.q, page: raw.page ?? 1, pageSize: 100 });

  const result = await listMinistries(ctx, query);
  if (!result.ok) return <Alert>{result.error.message}</Alert>;

  const { rows } = result.data;
  const ministries = rows.filter((r) => asCategory(r.category) === "ministry");
  const departments = rows.filter((r) => asCategory(r.category) === "department");
  const canWrite = can(ctx, "ministry.write");

  const groups = [
    {
      key: "ministry",
      title: "Ministries",
      items: ministries,
      empty: "Children's, Evangelism, Pentecost Men's, Women's, Youth…",
      add: "Add ministry",
      href: "/ministries/new",
    },
    {
      key: "department",
      title: "Departments",
      items: departments,
      empty: "Media, Ushering, Choir & Instrumentalists, Berean Theatre…",
      add: "Add department",
      href: "/ministries/new?type=department",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Ministries & Departments"
        description={`${count(ministries.length, "ministry", "ministries")} · ${count(departments.length, "department", "departments")}`}
        actions={
          canWrite ? (
            <>
              <Link href="/ministries/new" className={buttonVariants({ size: "sm" })}>
                Add ministry
              </Link>
              <Link
                href="/ministries/new?type=department"
                className={buttonVariants({ size: "sm", variant: "outline" })}
              >
                Add department
              </Link>
            </>
          ) : null
        }
      />

      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`group-${g.key}`}>
            <h2 id={`group-${g.key}`} className="mb-3 text-base font-semibold">
              {g.title}
              <span className="ml-2 text-sm font-normal text-muted-foreground">{g.items.length}</span>
            </h2>

            {g.items.length === 0 ? (
              <EmptyState
                title={`No ${g.title.toLowerCase()} yet`}
                description={g.empty}
                action={
                  canWrite ? (
                    <Link href={g.href} className={buttonVariants({ size: "sm" })}>
                      {g.add}
                    </Link>
                  ) : null
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((ministry) => (
                  <Link key={ministry.id} href={`/ministries/${ministry.id}`} className="group">
                    <Card className="h-full p-5 transition-colors group-hover:border-primary/40">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="min-w-0 break-words font-medium group-hover:underline">
                          {ministry.name}
                        </h3>
                        {!ministry.is_active && <Badge tone="warning">Inactive</Badge>}
                      </div>
                      {ministry.code && (
                        <div className="mt-1">
                          <Badge tone="primary">{ministry.code}</Badge>
                        </div>
                      )}
                      {ministry.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                          {ministry.description}
                        </p>
                      )}
                      <p className="mt-3 text-sm">
                        <span className="font-medium tabular-nums">{ministry.memberCount}</span>
                        <span className="text-muted-foreground">
                          {ministry.memberCount === 1 ? " member" : " members"}
                        </span>
                      </p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
