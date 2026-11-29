"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  requestPasswordReset,
  type AuthFormState,
} from "../actions/auth.actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
    >
      {pending ? "Sending link…" : "Send reset link"}
    </button>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-card-foreground">
        {title}
      </h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {subtitle}
      </p>
    </>
  );
}

export function ForgotPasswordForm({ expired = false }: { expired?: boolean }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    requestPasswordReset,
    {},
  );

  if (state.emailSent) {
    return (
      <>
        <Heading
          title="Check your email"
          subtitle="Use the link in the email to choose a new password."
        />
        <p
          role="status"
          className="mt-6 rounded-md bg-primary/10 p-3 text-sm text-foreground"
        >
          If an account uses that email, we&apos;ve sent it a password reset
          link. Click the <strong>Choose a new password</strong> button in that
          email. Check your spam folder if it doesn&apos;t arrive in a few
          minutes.
        </p>
        <a
          href="/login"
          className="mt-4 block text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          Back to sign in
        </a>
      </>
    );
  }

  return (
    <>
      <Heading
        title="Reset your password"
        subtitle="Enter your email and we will send you a recovery link."
      />
      {expired && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          That reset link is invalid or has expired. Request a new one below.
        </p>
      )}
      <form action={formAction} className="mt-6 space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-describedby={
              state.fieldErrors?.email ? "email-error" : undefined
            }
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {state.fieldErrors?.email && (
            <p
              id="email-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {state.fieldErrors.email[0]}
            </p>
          )}
        </div>
        {state.error && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
          >
            {state.error}
          </p>
        )}
        <SubmitButton />
        <a
          href="/login"
          className="block text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          Back to sign in
        </a>
      </form>
    </>
  );
}
