"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { startGivingAction, type GiveFormState } from "./giving.actions";

const QUICK_AMOUNTS = [20, 50, 100, 200, 500];

function Submit({ amount }: { amount: string }) {
  const { pending } = useFormStatus();
  const n = Number(amount);
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      <Lock aria-hidden className="h-4 w-4" />
      {pending
        ? "Opening secure payment…"
        : n > 0
          ? `Give GHS ${n.toLocaleString("en-GH", { minimumFractionDigits: 2 })}`
          : "Continue to payment"}
    </Button>
  );
}

export function GiveForm({ types }: { types: { id: string; name: string }[] }) {
  const [state, action] = useActionState<GiveFormState, FormData>(
    startGivingAction,
    {},
  );
  const [amount, setAmount] = useState(state.values?.amount ?? "");
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}

      <Field
        id="contribution_type_id"
        label="What are you giving towards?"
        required
        error={err("contribution_type_id")}
      >
        <Select
          name="contribution_type_id"
          defaultValue={
            state.values?.contribution_type_id ??
            (types.length === 1 ? types[0]?.id : "")
          }
        >
          {types.length !== 1 && <option value="">Choose…</option>}
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="amount" label="Amount (GHS)" required error={err("amount")}>
        <Input
          name="amount"
          type="number"
          inputMode="decimal"
          min={1}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="text-lg"
        />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-2" aria-label="Quick amounts">
        {QUICK_AMOUNTS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setAmount(String(n))}
            className={cn(
              "h-10 rounded-full border px-4 text-sm font-medium hover:border-primary/50",
              Number(amount) === n &&
                "border-primary bg-primary/10 text-primary",
            )}
          >
            GHS {n}
          </button>
        ))}
      </div>

      <Submit amount={amount} />
      <p className="text-center text-xs text-muted-foreground">
        You&apos;ll pay on Paystack&apos;s secure page with{" "}
        <strong>MTN MoMo, Telecel Cash, AT Money</strong> or a bank card. BEAMS
        never sees your PIN or card details.
      </p>
    </form>
  );
}
