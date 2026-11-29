import type { Metadata } from "next";
import Image from "next/image";
import { ForgotPasswordForm } from "@/modules/auth/components/forgot-password-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <Image
          src="/logo.png"
          alt="The Church of Pentecost · Berea English Assembly"
          width={96}
          height={96}
          priority
          className="mx-auto h-24 w-24"
        />
        <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-card-foreground">
          Reset your password
        </h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Enter your email and we will send you a recovery link.
        </p>
        {expired && (
          <p role="alert" className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            That reset link is invalid or has expired. Request a new one below.
          </p>
        )}
        <ForgotPasswordForm />
      </div>
    </main>
  );
}