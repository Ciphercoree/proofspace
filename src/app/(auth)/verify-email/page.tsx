import type { Metadata } from "next";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { ResendForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

export default function VerifyPage() {
  return (
    <>
      <span className="mb-8 grid size-14 place-items-center rounded-2xl bg-volt/10 text-volt-bright">
        <MailCheck className="size-7" aria-hidden />
      </span>
      <AuthHeading kicker="One more step" title="Check your email" />
      <Suspense fallback={null}>
        <ResendForm />
      </Suspense>
    </>
  );
}
