import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { LoginForm } from "@/components/auth/AuthForms";
import { FormSkeleton } from "@/components/forms/FormSkeleton";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <>
      <AuthHeading kicker="Welcome back" title="Log in">
        New here?{" "}
        <Link href="/signup" className="text-volt-bright underline-offset-4 hover:underline">Create an account</Link>
      </AuthHeading>
      <Suspense fallback={<FormSkeleton />}>
        <LoginForm />
      </Suspense>
    </>
  );
}
