import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <section className="mx-auto flex min-h-[80svh] max-w-xl flex-col items-center justify-center px-5 pt-24 text-center">
      <CheckCircle2 className="size-10 text-ev-verified" aria-hidden />
      <h1 className="mt-6 text-4xl font-bold tracking-tight">Your account is deleted.</h1>
      <p className="mt-4 text-fg-muted">
        Your profile, skills, projects and uploaded files have been removed, and you are signed out. Thank you for trying PROOFSPACE.
      </p>
      <Link href="/" className="mt-8 rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">
        Back to the homepage
      </Link>
    </section>
  );
}
