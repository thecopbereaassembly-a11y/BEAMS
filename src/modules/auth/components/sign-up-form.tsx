"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signUp, type SignUpFormState } from "../actions/auth.actions";
import { RolePicker } from "./role-picker";

const inputClass =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
    >
      {pending ? "Creating your account…" : "Create account"}
    </button>
  );
}

function TextField({
  name,
  label,
  type = "text",
  autoComplete,
  hint,
  optional,
  error,
}: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
  optional?: boolean;
  error?: string;
}) {
  const describedBy = error
    ? `${name}-error`
    : hint
      ? `${name}-hint`
      : undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {optional && (
          <span className="ml-1 font-normal text-muted-foreground">
            (optional)
          </span>
        )}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={inputClass}
      />
      {error ? (
        <p
          id={`${name}-error`}
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Heading({ title }: { title: string }) {
  return (
    <>
      <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-card-foreground">
        {title}
      </h1>
      <p className="mt-1 text-center text-sm text-muted-foreground">
        The Church of Pentecost · Berea English Assembly
      </p>
    </>
  );
}

export function SignUpForm({
  roles,
}: {
  roles: { key: string; name: string }[];
}) {
  const [state, formAction] = useActionState<SignUpFormState, FormData>(
    signUp,
    {},
  );
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  if (state.checkEmail) {
    return (
      <>
        <Heading title="Check your email" />
        <div
          role="status"
          className="mt-6 space-y-3 break-words rounded-md bg-primary/10 p-4 text-sm"
        >
          <p className="font-medium">Your account has been created.</p>
          <p>
            We sent a confirmation link to <strong>{state.email}</strong>. Click
            the <strong>Confirm my email address</strong> button in that email
            to activate your account.
          </p>
          <p className="text-muted-foreground">
            Didn&apos;t get it? Check your spam folder. If you already have an
            account, just sign in instead.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Heading title="Create your BEAMS account" />
      <form action={formAction} className="mt-6 space-y-4" noValidate>
        {state.error && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
          >
            {state.error}
          </p>
        )}

        <TextField
          name="full_name"
          label="Full name"
          autoComplete="name"
          error={err("full_name")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            error={err("email")}
          />
          <TextField
            name="phone"
            label="Phone"
            type="tel"
            autoComplete="tel"
            optional
            error={err("phone")}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={err("password")}
          />
          <TextField
            name="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={err("confirmPassword")}
          />
        </div>

        {roles.length > 0 && (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">
              Do you serve in a church role?
              <span className="ml-1 font-normal text-muted-foreground">
                (optional)
              </span>
            </legend>
            <RolePicker roles={roles} />
            <p className="text-xs text-muted-foreground">
              Everyone gets <strong>Member</strong> access straight away. You
              can choose more than one role; each is switched on only after the
              church office approves it.
            </p>
          </fieldset>
        )}

        <SubmitButton />
      </form>
    </>
  );
}
