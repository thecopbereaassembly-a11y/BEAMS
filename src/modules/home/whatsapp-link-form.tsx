"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import {
  saveWhatsAppLinkAction,
  type LinkFormState,
} from "./community.actions";

function Save() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? "Saving…" : "Save link"}
    </Button>
  );
}

export function WhatsAppLinkForm({ current }: { current: string | null }) {
  const [state, action] = useActionState<LinkFormState, FormData>(
    saveWhatsAppLinkAction,
    {},
  );
  return (
    <form action={action} className="space-y-3" noValidate>
      <Field
        id="whatsapp_url"
        label="WhatsApp group invite link"
        hint="Shown on everyone's Home page. Leave empty to hide it."
        error={
          state.fieldErrors?.whatsapp_url?.[0] ??
          (state.fieldErrors ? undefined : state.error)
        }
      >
        <Input
          name="whatsapp_url"
          type="url"
          inputMode="url"
          defaultValue={current ?? ""}
          placeholder="https://chat.whatsapp.com/…"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Save />
        {state.success && (
          <span className="text-sm text-success">{state.success}</span>
        )}
      </div>
    </form>
  );
}
