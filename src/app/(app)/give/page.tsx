import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { Alert, Card, PageHeader } from "@/components/ui/primitives";
import { GiveForm } from "@/modules/giving/give-form";
import { listGivingTypes } from "@/modules/giving/giving.service";
import { isGivingEnabled, isTestMode } from "@/modules/giving/paystack";

export const metadata: Metadata = { title: "Give online" };

export default async function GivePage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/give");

  if (!isGivingEnabled() || !ctx.assemblyId) {
    return (
      <div className="mx-auto max-w-lg">
        <PageHeader title="Give online" />
        <Alert tone="warning">
          Online giving isn&apos;t switched on yet. Please give at church for
          now.
        </Alert>
      </div>
    );
  }

  const types = await listGivingTypes(ctx.assemblyId);

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title="Give online"
        description="Tithes, offerings and gifts by Mobile Money or card. Your receipt appears in My profile."
      />
      {isTestMode() && (
        <div className="mb-4">
          <Alert tone="warning">Test mode — no real money will be taken.</Alert>
        </div>
      )}
      <Card className="p-5 sm:p-6">
        {types.length === 0 ? (
          <Alert>
            No giving types are set up yet. Please ask the finance office.
          </Alert>
        ) : (
          <GiveForm types={types} />
        )}
      </Card>
    </div>
  );
}
