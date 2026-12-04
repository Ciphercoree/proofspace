import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/AuthHeading";
import { ResetForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPage() {
  return (
    <>
      <AuthHeading kicker="Account recovery" title="Choose a new password" />
      <ResetForm />
    </>
  );
}
