import type { Metadata } from "next";
import { Suspense } from "react";
import { Building2, MessageSquareText, Newspaper } from "lucide-react";
import { ContactForm } from "@/components/forms/ContactForm";
import { FormSkeleton } from "@/components/forms/FormSkeleton";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the PROOFSPACE team about hiring, partnerships, press or feedback.",
};

const REASONS = [
  { icon: Building2, t: "Hiring", b: "Want to publish the first opportunities, or try Employer Studio early?" },
  { icon: MessageSquareText, t: "Feedback", b: "Tell us what would make PROOFSPACE genuinely useful to you." },
  { icon: Newspaper, t: "Press and partnerships", b: "Schools, bootcamps, communities and organisations." },
];

export default function ContactPage() {
  return (
    <>
      <PageHeader kicker="Contact" lines={["Let’s talk."]} intro="Questions, ideas, hiring plans or feedback: every message is read by a person." />
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-32 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
        <ul className="space-y-4">
          {REASONS.map(({ icon: Icon, t, b }) => (
            <li key={t} className="flex gap-4 rounded-card border border-line p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-volt-bright" aria-hidden />
              <div>
                <h2 className="font-bold">{t}</h2>
                <p className="mt-1 text-sm text-fg-muted">{b}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="glass edge rounded-panel p-6 sm:p-9">
          <Suspense fallback={<FormSkeleton />}>
            <ContactForm />
          </Suspense>
        </div>
      </section>
    </>
  );
}
