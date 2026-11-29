import type { Metadata } from "next";
import Image from "next/image";
import { SignUpForm } from "@/modules/auth/components/sign-up-form";
import { listRequestableRoles } from "@/modules/auth/services/self-signup.service";

export const metadata: Metadata = { title: "Create an account" };

// Roles are read live, so ones added in Roles & Permissions appear here.
export const dynamic = "force-dynamic";

export default async function SignUpPage() {
  // If the role list can't load, still let people sign up as Members.
  const roles = await listRequestableRoles().catch((error: unknown) => {
    console.error("[sign-up] could not load roles", error);
    return [];
  });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-lg rounded-xl border bg-card p-8 shadow-sm">
        <Image
          src="/logo.png"
          alt="The Church of Pentecost · Berea English Assembly"
          width={96}
          height={96}
          priority
          className="mx-auto h-24 w-24"
        />
        <h1 className="mt-4 text-center text-2xl font-semibold tracking-tight text-card-foreground">
          Create your BEAMS account
        </h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Berea English Assembly · The Church of Pentecost
        </p>

        <SignUpForm roles={roles} />

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <a href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </a>
        </p>
      </div>
    </main>
  );
}
