"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { navLinks } from "@/lib/site";

export function SiteHeader() {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [menuPath, setMenuPath] = useState(pathname);

  // Close the mobile menu when the route changes (adjusting state during render,
  // as React recommends, instead of in an effect).
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  // Hide on scroll down, show on scroll up.
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 24);
    setHidden(!open && y > 320 && y > prev + 2);
    if (y < prev - 2) setHidden(false);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const highlight = hovered ?? navLinks.find((l) => isActive(l.href))?.href ?? null;

  return (
    <>
      <motion.header
        initial={false}
        animate={{ y: hidden && !reduce ? "-110%" : "0%" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4"
      >
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full py-2 pl-5 pr-2 transition-[background-color,border-color,box-shadow] duration-500 ${
            scrolled || open
              ? "glass shadow-[0_10px_40px_-20px_rgb(0_0_0/0.8)]"
              : "border border-transparent bg-transparent"
          }`}
        >
          <Logo />

          <nav aria-label="Main" className="hidden lg:block" onPointerLeave={() => setHovered(null)}>
            <ul className="flex items-center gap-1">
              {navLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onPointerEnter={() => setHovered(l.href)}
                    onFocus={() => setHovered(l.href)}
                    onBlur={() => setHovered(null)}
                    aria-current={isActive(l.href) ? "page" : undefined}
                    className={`relative block rounded-full px-4 py-2 text-sm transition-colors ${
                      isActive(l.href) ? "text-fg" : "text-fg-muted hover:text-fg"
                    }`}
                  >
                    {highlight === l.href && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 -z-10 rounded-full bg-fg/[0.07]"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1.5">
            <Link
              href="/about"
              className="hidden rounded-full px-4 py-2 text-sm text-fg-muted transition-colors hover:text-fg sm:block"
            >
              About
            </Link>
            <Link
              href="/join"
              className="hidden items-center gap-1.5 rounded-full bg-volt px-4 py-2.5 text-sm font-semibold text-volt-ink transition-shadow hover:shadow-[0_8px_30px_-8px_var(--volt)] sm:inline-flex"
            >
              Get early access
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="grid size-10 place-items-center rounded-full text-fg hover:bg-fg/[0.07] lg:hidden"
            >
              {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-40 flex flex-col bg-bg px-6 pb-10 pt-28 lg:hidden"
          >
            <nav aria-label="Mobile">
              <ul className="space-y-1">
                {[...navLinks, { href: "/about", label: "About" }, { href: "/contact", label: "Contact" }].map((l, i) => (
                  <li key={l.href} className="overflow-hidden">
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      transition={{ delay: 0.18 + i * 0.05, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <Link
                        href={l.href}
                        className="flex items-baseline justify-between border-b border-line py-3 font-display text-3xl font-semibold tracking-tight"
                      >
                        {l.label}
                        <span className="font-mono text-xs text-fg-faint">0{i + 1}</span>
                      </Link>
                    </motion.div>
                  </li>
                ))}
              </ul>
            </nav>
            <Link
              href="/join"
              className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-volt px-6 py-4 font-semibold text-volt-ink"
            >
              Get early access <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
