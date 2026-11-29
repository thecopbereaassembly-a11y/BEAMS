import "server-only";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AuthContext } from "@/shared/rbac/can";
import { AppError, err, ok, type Result } from "@/shared/errors/result";
import {
  initializeTransaction,
  toPesewas,
  verifyTransaction,
} from "./paystack";
import {
  finalStatus,
  toContributionChannel,
  type GiveValues,
} from "./giving.schema";

/**
 * Online giving.
 *
 *  1. startGiving — records a 'pending' online_payment and sends the giver to
 *     Paystack's checkout (MoMo on any network, or card).
 *  2. settlePayment — called from the return page AND the webhook. It asks
 *     Paystack directly for the outcome, checks the amount, and turns a
 *     successful payment into a contribution + receipt exactly once.
 *
 * Writes use the service role: givers have no finance permissions, and the
 * money facts come from Paystack's API, never from the browser.
 */

export interface GivingType {
  id: string;
  name: string;
}

export async function listGivingTypes(
  assemblyId: string,
): Promise<GivingType[]> {
  const { data } = await createAdminClient()
    .from("contribution_type")
    .select("id, name")
    .eq("assembly_id", assemblyId)
    .eq("is_active", true)
    .order("name");
  return data ?? [];
}

const newReference = () =>
  `BEAMS-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`.toUpperCase();

export async function startGiving(
  ctx: AuthContext,
  values: GiveValues,
  callbackUrl: string,
): Promise<Result<{ authorizationUrl: string }>> {
  if (!ctx.assemblyId)
    return err(
      AppError.forbidden("Your account isn't linked to an assembly yet."),
    );
  const admin = createAdminClient();

  const [{ data: type }, { data: user }] = await Promise.all([
    admin
      .from("contribution_type")
      .select("id, name, default_fund_id, is_active, assembly_id")
      .eq("id", values.contribution_type_id)
      .maybeSingle(),
    admin.from("app_user").select("email").eq("id", ctx.userId).maybeSingle(),
  ]);
  if (!type || type.assembly_id !== ctx.assemblyId || !type.is_active) {
    return err(
      AppError.validation({
        contribution_type_id: ["Choose what you are giving towards"],
      }),
    );
  }
  if (!user?.email)
    return err(
      new AppError(
        "validation",
        "Your account needs an email address to give online.",
      ),
    );

  const reference = newReference();
  const { error } = await admin.from("online_payment").insert({
    assembly_id: ctx.assemblyId,
    reference,
    app_user_id: ctx.userId,
    member_id: ctx.memberId,
    contribution_type_id: type.id,
    fund_id: type.default_fund_id,
    amount: values.amount,
    payer_email: user.email,
  });
  if (error) throw new Error(`Could not start the payment: ${error.message}`);

  const { authorizationUrl } = await initializeTransaction({
    email: user.email,
    amountPesewas: toPesewas(values.amount),
    reference,
    callbackUrl,
    metadata: { giving_type: type.name, source: "BEAMS" },
  });
  return ok({ authorizationUrl });
}

export type SettleOutcome =
  | {
      status: "success";
      amount: number;
      typeName: string;
      receiptNo: string | null;
    }
  | {
      status: "pending" | "failed" | "abandoned";
      amount: number;
      typeName: string;
    }
  | { status: "not_found" };

async function receiptFor(
  contributionId: string | null,
): Promise<string | null> {
  if (!contributionId) return null;
  const { data } = await createAdminClient()
    .from("receipt")
    .select("receipt_no")
    .eq("contribution_id", contributionId)
    .maybeSingle();
  return data?.receipt_no ?? null;
}

const accraDate = (iso: string | null) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(
    iso ? new Date(iso) : new Date(),
  );

export async function settlePayment(reference: string): Promise<SettleOutcome> {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("online_payment")
    .select("*, contribution_type:contribution_type_id(name)")
    .eq("reference", reference)
    .maybeSingle();
  if (!payment) return { status: "not_found" };

  const typeName =
    (payment.contribution_type as { name?: string } | null)?.name ?? "Giving";
  const amount = Number(payment.amount);

  if (payment.status === "success") {
    return {
      status: "success",
      amount,
      typeName,
      receiptNo: await receiptFor(payment.contribution_id),
    };
  }

  const tx = await verifyTransaction(reference);
  const outcome = finalStatus(tx.status);

  if (outcome !== "success") {
    if (outcome) {
      await admin
        .from("online_payment")
        .update({
          status: outcome,
          channel: tx.channel,
          provider_response: tx as never,
        })
        .eq("id", payment.id)
        .eq("status", "pending");
    }
    return { status: outcome ?? "pending", amount, typeName };
  }

  // The amount actually paid must be exactly what we asked for, in cedis.
  if (tx.currency !== "GHS" || tx.amount !== toPesewas(amount)) {
    console.error("[giving] amount mismatch — not recorded", {
      reference,
      expected: amount,
      got: tx.amount,
      currency: tx.currency,
    });
    await admin
      .from("online_payment")
      .update({ status: "failed", provider_response: tx as never })
      .eq("id", payment.id)
      .eq("status", "pending");
    return { status: "failed", amount, typeName };
  }

  // Claim the payment atomically: only one caller (return page or webhook) wins.
  const { data: claimed } = await admin
    .from("online_payment")
    .update({
      status: "success",
      channel: tx.channel,
      paid_at: tx.paid_at,
      provider_response: tx as never,
    })
    .eq("id", payment.id)
    .neq("status", "success")
    .select("id")
    .maybeSingle();
  if (!claimed) {
    const { data: again } = await admin
      .from("online_payment")
      .select("contribution_id")
      .eq("id", payment.id)
      .maybeSingle();
    return {
      status: "success",
      amount,
      typeName,
      receiptNo: await receiptFor(again?.contribution_id ?? null),
    };
  }

  try {
    const contributedOn = accraDate(tx.paid_at);
    const { data: contribution, error } = await admin
      .from("contribution")
      .insert({
        assembly_id: payment.assembly_id,
        member_id: payment.member_id,
        contribution_type_id: payment.contribution_type_id,
        fund_id: payment.fund_id,
        amount,
        currency: "GHS",
        channel: toContributionChannel(tx.channel),
        reference: `Paystack ${reference}`,
        contributed_on: contributedOn,
        note: "Given online (Paystack)",
        created_by: payment.app_user_id,
        updated_by: payment.app_user_id,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { data: receiptNo, error: numberErr } = await admin.rpc(
      "next_number",
      {
        p_assembly: payment.assembly_id,
        p_scope: "receipt",
      },
    );
    if (numberErr) throw new Error(numberErr.message);

    await admin.from("receipt").insert({
      assembly_id: payment.assembly_id,
      receipt_no: receiptNo,
      contribution_id: contribution.id,
      member_id: payment.member_id,
      amount,
      currency: "GHS",
      issued_on: contributedOn,
      created_by: payment.app_user_id,
    });

    await admin
      .from("online_payment")
      .update({ contribution_id: contribution.id })
      .eq("id", payment.id);
    return { status: "success", amount, typeName, receiptNo };
  } catch (e) {
    // Put it back so the next attempt (webhook retry or page refresh) records it.
    await admin
      .from("online_payment")
      .update({ status: "pending" })
      .eq("id", payment.id);
    throw new Error(
      `Could not record the gift ${reference}: ${e instanceof Error ? e.message : e}`,
    );
  }
}
