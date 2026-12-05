import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[80svh] max-w-3xl flex-col items-center justify-center px-5 pt-24 text-center">
      <LogoMark className="size-14 text-fg-faint" />
      <p className="mt-8 font-mono text-sm text-volt-bright">404 · No evidence found</p>
      <h1 className="mt-4 text-headline font-bold">This page can’t be proven to exist.</h1>
      <p className="mt-5 text-fg-muted">The link may be broken, or the page may have moved.</p>
      <Link href="/" className="mt-10 rounded-full bg-volt-fill px-6 py-3.5 text-sm font-semibold text-volt-ink">
        Back to the homepage
      </Link>
    </section>
  );
}
