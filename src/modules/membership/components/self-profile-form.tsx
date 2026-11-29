"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/primitives";
import {
  GENDERS,
  GENDER_LABELS,
  MARITAL_LABELS,
  MARITAL_STATUSES,
} from "../schemas/member.schema";
import {
  updateMyProfileAction,
  type SelfProfileFormState,
} from "../actions/self-profile.actions";

/** The member row (or any subset); non-text columns are simply ignored. */
export type SelfProfileDefaults = Partial<Record<string, unknown>>;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      {pending ? "Saving…" : label}
    </Button>
  );
}

/** Phone as people type it locally: +233244123456 → 0244123456. */
const localPhone = (v: string) => (v.startsWith("+233") ? `0${v.slice(4)}` : v);

export function SelfProfileForm({
  defaults,
  mode,
}: {
  defaults: SelfProfileDefaults;
  /** "complete" = first-run step after sign-up; "edit" = My profile → Edit. */
  mode: "complete" | "edit";
}) {
  const [state, formAction] = useActionState<SelfProfileFormState, FormData>(
    updateMyProfileAction,
    {},
  );

  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const text = (k: string) => {
    if (state.values && k in state.values) return state.values[k] ?? "";
    const v = defaults[k];
    if (typeof v !== "string") return "";
    return k === "primary_phone" ? localPhone(v) : v;
  };
  const checked = (k: string) =>
    state.values ? state.values[k] === "on" : defaults[k] === true;

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <input type="hidden" name="mode" value={mode} />
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold">About you</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="first_name"
            label="First name"
            required
            error={err("first_name")}
          >
            <Input
              name="first_name"
              autoComplete="given-name"
              defaultValue={text("first_name")}
            />
          </Field>
          <Field
            id="last_name"
            label="Surname"
            required
            error={err("last_name")}
          >
            <Input
              name="last_name"
              autoComplete="family-name"
              defaultValue={text("last_name")}
            />
          </Field>
          <Field
            id="middle_name"
            label="Other names"
            error={err("middle_name")}
          >
            <Input
              name="middle_name"
              autoComplete="additional-name"
              defaultValue={text("middle_name")}
            />
          </Field>
          <Field
            id="preferred_name"
            label="Name you prefer to be called"
            hint="Optional — e.g. Ama instead of Amma"
            error={err("preferred_name")}
          >
            <Input
              name="preferred_name"
              autoComplete="nickname"
              defaultValue={text("preferred_name")}
            />
          </Field>
          <Field id="gender" label="Gender" required error={err("gender")}>
            <Select name="gender" defaultValue={text("gender")}>
              <option value="">Choose…</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {GENDER_LABELS[g]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="date_of_birth"
            label="Date of birth"
            required
            error={err("date_of_birth")}
          >
            <Input
              name="date_of_birth"
              type="date"
              autoComplete="bday"
              defaultValue={text("date_of_birth")}
            />
          </Field>
          <Field
            id="marital_status"
            label="Marital status"
            required
            error={err("marital_status")}
          >
            <Select name="marital_status" defaultValue={text("marital_status")}>
              <option value="">Choose…</option>
              {MARITAL_STATUSES.map((m) => (
                <option key={m} value={m}>
                  {MARITAL_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="wedding_anniversary"
            label="Wedding anniversary"
            hint="If married"
            error={err("wedding_anniversary")}
          >
            <Input
              name="wedding_anniversary"
              type="date"
              defaultValue={text("wedding_anniversary")}
            />
          </Field>
          <Field id="hometown" label="Hometown" error={err("hometown")}>
            <Input name="hometown" defaultValue={text("hometown")} />
          </Field>
          <Field
            id="nationality"
            label="Nationality"
            error={err("nationality")}
          >
            <Input
              name="nationality"
              autoComplete="country-name"
              defaultValue={
                text("nationality") || (mode === "complete" ? "Ghanaian" : "")
              }
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold">
          Contact and address
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="primary_phone"
            label="Phone number"
            required
            hint="e.g. 024 412 3456"
            error={err("primary_phone")}
          >
            <Input
              name="primary_phone"
              type="tel"
              autoComplete="tel"
              defaultValue={text("primary_phone")}
            />
          </Field>
          <Field
            id="residential_address"
            label="Where you live"
            required
            hint="Area or suburb, e.g. Dansoman, Sahara"
            error={err("residential_address")}
          >
            <Input
              name="residential_address"
              autoComplete="street-address"
              defaultValue={text("residential_address")}
            />
          </Field>
          <Field id="landmark" label="Nearest landmark" error={err("landmark")}>
            <Input name="landmark" defaultValue={text("landmark")} />
          </Field>
          <Field
            id="gps_address"
            label="Ghana Post GPS address"
            hint="Optional — e.g. GA-123-4567"
            error={err("gps_address")}
          >
            <Input name="gps_address" defaultValue={text("gps_address")} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">Baptism</legend>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="is_water_baptized"
            defaultChecked={checked("is_water_baptized")}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          I have been baptized in water
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="is_holy_spirit_baptized"
            defaultChecked={checked("is_holy_spirit_baptized")}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          I have been baptized in the Holy Spirit
        </label>
      </fieldset>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <Submit
          label={mode === "complete" ? "Save and continue" : "Save changes"}
        />
        {mode === "edit" && (
          <a
            href="/my"
            className="text-center text-sm text-muted-foreground hover:underline"
          >
            Cancel
          </a>
        )}
      </div>
    </form>
  );
}
