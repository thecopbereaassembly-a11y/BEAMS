import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import {
  settlePayment,
  type SettleOutcome,
} from "@/modules/giving/giving.service";
import { ghs } from "@/modules/finance/finance.constants";

export const metadata: Metadata = { title: "Thank you" };

/** Paystack sends the giver back here with ?reference=… after paying. */
export default async function GiveCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const sp = await searchParams;
  const reference = sp.reference ?? sp.trxref ?? "";

  let outcome: SettleOutcome = { status: "not_found" };
  let failedToCheck = false;
  if (/^BEAMS-[A-Z0-9-]+$/.test(reference)) {
    try {
      outcome = await settlePayment(reference);
    } catch (e) {
      console.error("[giving] settle on return failed", e);
      failedToCheck = true;
    }
  }

  const Icon =
    outcome.status === "success"
      ? CheckCircle2
      : outcome.status === "pending" || failedToCheck
        ? Clock
        : XCircle;
  const tone =
    outcome.status === "success"
      ? "text-success"
      : outcome.status === "pending" || failedToCheck
        ? "text-warning"
        : "text-destructive";

  return (
    <div className="mx-auto max-w-lg">
      <Card className="p-6 text-center sm:p-8">
        <Icon aria-hidden className={`mx-auto h-14 w-14 ${tone}`} />
        {failedToCheck ? (
          <>
            <h1 className="mt-4 text-xl font-semibold">
              We&apos;re confirming your payment
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              If money left your account, it will be recorded automatically
              within a few minutes. You don&apos;t need to pay again.
            </p>
          </>
        ) : outcome.status === "success" ? (
          <>
            <h1 className="mt-4 text-xl font-semibold">
              Thank you! God bless you.
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your {outcome.typeName.toLowerCase()} of{" "}
              <strong>{ghs(outcome.amount)}</strong> has been received.
            </p>
            {outcome.receiptNo && (
              <p className="mt-3 text-sm">
                Receipt no.{" "}
                <span className="font-mono font-semibold">
                  {outcome.receiptNo}
                </span>
              </p>
            )}
            <p className="mt-4 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
              &ldquo;Every man according as he purposeth in his heart, so let
              him give; not grudgingly, or of necessity: for God loveth a
              cheerful giver.&rdquo; — 2 Corinthians 9:7 (KJV)
            </p>
          </>
        ) : outcome.status === "pending" ? (
          <>
            <h1 className="mt-4 text-xl font-semibold">
              Waiting for your approval
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              If you paid with Mobile Money, approve the prompt on your phone.
              Your gift will be recorded as soon as it goes through — you
              don&apos;t need to pay again.
            </p>
          </>
        ) : outcome.status === "not_found" ? (
          <>
            <h1 className="mt-4 text-xl font-semibold">
              We couldn&apos;t find that payment
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              If you were charged, please contact the finance office.
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-xl font-semibold">
              The payment didn&apos;t go through
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              No money was taken. You can try again.
            </p>
          </>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {outcome.status !== "success" && !failedToCheck && (
            <Link href="/give" className={buttonVariants()}>
              Try again
            </Link>
          )}
          <Link href="/my" className={buttonVariants({ variant: "outline" })}>
            My giving
          </Link>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "ghost" })}
          >
            Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
