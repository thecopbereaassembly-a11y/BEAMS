"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/primitives";
import { saveCounsellorProfileAction, type CounselFormState } from "../counselling.actions";
import { EXPERTISE_AREAS, type CounsellorProfileValues } from "../counselling.schema";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Save profile"}
    </Button>
  );
}

export function CounsellorProfileForm({ defaults }: { defaults: CounsellorProfileValues }) {
  const [state, action] = useActionState<CounselFormState, FormData>(saveCounsellorProfileAction, {});
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const v = (k: "display_name" | "title" | "bio" | "availability") =>
    state.values?.[k] ?? defaults[k] ?? "";

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.saved && <Alert tone="success">Saved. Members now see your updated profile.</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="display_name" label="Name members see" required error={err("display_name")}>
          <Input name="display_name" defaultValue={v("display_name")} maxLength={80} />
        </Field>
        <Field id="title" label="Title (optional)" hint="e.g. Elder, Deaconess, Pastor" error={err("title")}>
          <Input name="title" defaultValue={v("title")} maxLength={60} />
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">
          Areas you can help with<span aria-hidden className="ml-0.5 text-destructive">*</span>
        </legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {EXPERTISE_AREAS.map((area) => (
            <label key={area} className="flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-sm hover:border-primary/40">
              <input
                type="checkbox"
                name="expertise"
                value={area}
                defaultChecked={defaults.expertise.includes(area)}
                className="h-4 w-4 shrink-0 rounded border-border accent-primary"
              />
              {area}
            </label>
          ))}
        </div>
        {err("expertise") && (
          <p role="alert" className="mt-1.5 text-sm text-destructive">
            {err("expertise")}
          </p>
        )}
      </fieldset>

      <Field
        id="bio"
        label="About you (optional)"
        hint="A few warm words so members feel at ease — your experience, how you like to help."
        error={err("bio")}
      >
        <Textarea name="bio" defaultValue={v("bio")} maxLength={600} rows={4} />
      </Field>

      <Field
        id="availability"
        label="When you usually reply (optional)"
        hint="e.g. Weekday evenings and Saturday mornings"
        error={err("availability")}
      >
        <Input name="availability" defaultValue={v("availability")} maxLength={160} />
      </Field>

      <div className="space-y-3 rounded-lg border p-4">
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name="is_listed"
            defaultChecked={defaults.is_listed}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
          />
          <span>
            <span className="font-medium">Show me in the counsellor directory</span>
            <span className="block text-muted-foreground">Untick to hide yourself completely. Existing conversations carry on.</span>
          </span>
        </label>
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name="is_accepting"
            defaultChecked={defaults.is_accepting}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
          />
          <span>
            <span className="font-medium">I&apos;m taking new conversations</span>
            <span className="block text-muted-foreground">Untick when you&apos;re away or full — you stay listed but members can&apos;t start new chats.</span>
          </span>
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        Your profile photo from My profile is shown in the directory.
      </p>
      <Submit />
    </form>
  );
}
