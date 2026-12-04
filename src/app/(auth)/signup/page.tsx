import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create your account", robots: { index: false } };

export default function SignupPage() {
  return (
    <>
      <AuthHeading kicker="Start proving" title="Create your account">
        Already have one?{" "}
        <Link href="/login" className="text-volt-bright underline-offset-4 hover:underline">Log in</Link>
      </AuthHeading>
      <SignupForm />
    </>
  );
}
