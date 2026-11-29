"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/primitives";
import {
  saveAnnouncementAction,
  type AnnouncementFormState,
} from "./announcement.actions";

function Submit({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      {pending ? "Saving…" : editing ? "Save changes" : "Post announcement"}
    </Button>
  );
}

export function AnnouncementForm({
  announcement,
  today,
}: {
  announcement?: {
    id: string;
    title: string;
    body: string;
    starts_on: string;
    ends_on: string | null;
    is_pinned: boolean;
  };
  today: string;
}) {
  const [state, formAction] = useActionState<AnnouncementFormState, FormData>(
    saveAnnouncementAction,
    {},
  );
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const val = (k: "title" | "body" | "starts_on" | "ends_on") =>
    state.values?.[k] ??
    (announcement ? (announcement[k] ?? "") : k === "starts_on" ? today : "");
  const pinned = state.values
    ? state.values.is_pinned === "on"
    : (announcement?.is_pinned ?? false);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {announcement && (
        <input type="hidden" name="id" value={announcement.id} />
      )}
      {state.error && <Alert>{state.error}</Alert>}

      <Field id="title" label="Title" required error={err("title")}>
        <Input
          name="title"
          maxLength={160}
          defaultValue={val("title")}
          placeholder="e.g. Harvest Thanksgiving Service"
        />
      </Field>
      <Field id="body" label="Announcement" required error={err("body")}>
        <Textarea
          name="body"
          rows={5}
          maxLength={4000}
          defaultValue={val("body")}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="starts_on"
          label="Show from"
          required
          error={err("starts_on")}
        >
          <Input name="starts_on" type="date" defaultValue={val("starts_on")} />
        </Field>
        <Field
          id="ends_on"
          label="Show until"
          hint="Optional — leave empty to keep it showing"
          error={err("ends_on")}
        >
          <Input name="ends_on" type="date" defaultValue={val("ends_on")} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_pinned"
          defaultChecked={pinned}
          className="h-4 w-4 rounded border-border accent-primary"
        />
        Pin to the top
      </label>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <Submit editing={Boolean(announcement)} />
        {announcement && (
          <a
            href="/announcements"
            className="text-center text-sm text-muted-foreground hover:underline"
          >
            Cancel
          </a>
        )}
      </div>
    </form>
  );
}
