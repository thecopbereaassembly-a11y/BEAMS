import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "@/modules/auth/components/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; link?: string }>;
}) {
  const { next, link } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <Image
          src="/logo.png"
          alt="The Church of Pentecost · Berea English Assembly"
          width={96}
          height={96}
          priority
          className="mx-auto h-24 w-24"
        />
        <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-card-foreground">
          BEAMS
        </h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          The Church of Pentecost · Berea English Assembly
        </p>

        {link === "expired" && (
          <p role="alert" className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            That link is invalid or has expired. If you just signed up, try signing
            in — or sign up again to get a fresh confirmation email.
          </p>
        )}

        <LoginForm next={next} />

        <p className="mt-6 text-center text-sm text-muted-foreground">
          New to BEAMS?{" "}
          <a href="/sign-up" className="font-medium text-primary underline-offset-4 hover:underline">
            Create an account
          </a>
        </p>
      </div>
    </main>
  );
}
