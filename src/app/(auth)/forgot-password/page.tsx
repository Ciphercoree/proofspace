import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { ForgotForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <>
      <AuthHeading kicker="Account recovery" title="Reset your password">
        Enter your email and we’ll send you a link to choose a new password.
      </AuthHeading>
      <ForgotForm />
      <p className="mt-8 text-sm text-fg-muted">
        Remembered it? <Link href="/login" className="text-volt-bright underline-offset-4 hover:underline">Log in</Link>
      </p>
    </>
  );
}
