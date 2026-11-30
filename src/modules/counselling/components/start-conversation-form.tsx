"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { EyeOff, Lock, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { startConversationAction, type CounselFormState } from "../counselling.actions";
import { MAX_MESSAGE_CHARS } from "../counselling.schema";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      <Lock aria-hidden className="h-4 w-4" />
      {pending ? "Starting…" : "Start private conversation"}
    </Button>
  );
}

export function StartConversationForm({
  profileId,
  counsellorName,
  expertise,
}: {
  profileId: string;
  counsellorName: string;
  expertise: string[];
}) {
  const [state, action] = useActionState<CounselFormState, FormData>(startConversationAction, {});
  const [identity, setIdentity] = useState(state.values?.identity || "anonymous");
  const [message, setMessage] = useState(state.values?.message ?? "");
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  const options = [
    {
      value: "anonymous",
      icon: EyeOff,
      title: "Stay anonymous",
      body: `${counsellorName} won't see your name, photo or phone — just "Anonymous" and a short code.`,
    },
    {
      value: "named",
      icon: UserRound,
      title: "Show my name",
      body: `${counsellorName} sees your name and profile photo.`,
    },
  ];

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="counsellor_profile_id" value={profileId} />

      <fieldset>
        <legend className="text-sm font-medium">
          How would you like to appear?<span aria-hidden className="ml-0.5 text-destructive">*</span>
        </legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {options.map((o) => {
            const Icon = o.icon;
            const checked = identity === o.value;
            return (
              <label
                key={o.value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  checked ? "border-primary bg-primary/5" : "hover:border-primary/40",
                )}
              >
                <input
                  type="radio"
                  name="identity"
                  value={o.value}
                  checked={checked}
                  onChange={() => setIdentity(o.value)}
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Icon aria-hidden className="h-4 w-4" />
                    {o.title}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">{o.body}</span>
                </span>
              </label>
            );
          })}
        </div>
        {err("identity") && (
          <p role="alert" className="mt-1.5 text-sm text-destructive">
            {err("identity")}
          </p>
        )}

        {identity === "named" && (
          <div className="mt-3">
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                name="share_phone"
                defaultChecked={state.values?.share_phone === "on"}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span>Also share my phone number, so {counsellorName} can call me</span>
            </label>
            {err("share_phone") && (
              <p role="alert" className="mt-1.5 text-sm text-destructive">
                {err("share_phone")}
              </p>
            )}
          </div>
        )}
      </fieldset>

      {expertise.length > 0 && (
        <Field
          id="topic"
          label="What is it about? (optional)"
          hint="Helps the counsellor prepare. You can leave this blank."
        >
          <Select name="topic" defaultValue={state.values?.topic ?? ""}>
            <option value="">Prefer not to say</option>
            {expertise.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field id="message" label="Your first message" required error={err("message")}>
        <Textarea
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_MESSAGE_CHARS}
          rows={6}
          placeholder="Share as much or as little as you're comfortable with."
        />
      </Field>
      <p className="-mt-4 text-right text-xs text-muted-foreground">
        {message.length}/{MAX_MESSAGE_CHARS}
      </p>

      <Submit />
      <p className="text-center text-xs text-muted-foreground">
        Only you and {counsellorName} can read this conversation — not church
        administrators or other leaders.
      </p>
    </form>
  );
}
