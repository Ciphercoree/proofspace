"use client";

import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useRef } from "react";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "paper";
  className?: string;
};

const styles = {
  primary:
    "bg-volt-fill text-volt-ink shadow-[0_0_0_1px_rgb(255_255_255/0.12)_inset,0_10px_30px_-10px_var(--volt)] hover:shadow-[0_0_0_1px_rgb(255_255_255/0.2)_inset,0_16px_50px_-8px_var(--volt)]",
  ghost: "border border-line-strong text-fg hover:border-fg/60 hover:bg-fg/[0.04]",
  paper: "bg-fg text-bg hover:shadow-[0_14px_40px_-12px_var(--fg)]",
};

// Module level: creating this during render would remount the link on every update.
const MotionLink = motion.create(Link);

/** A link styled as a button that leans toward the pointer. Mouse only, off for reduced motion. */
export function MagneticButton({ href, children, variant = "primary", className = "" }: Props) {
  const ref = useRef<HTMLAnchorElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 250, damping: 17 });
  const sy = useSpring(y, { stiffness: 250, damping: 17 });

  const onMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * 0.25);
    y.set((e.clientY - (r.top + r.height / 2)) * 0.35);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <MotionLink
      ref={ref}
      href={href}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ x: sx, y: sy }}
      className={`group relative inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-[box-shadow,border-color,background-color] duration-300 ${styles[variant]} ${className}`}
    >
      {children}
    </MotionLink>
  );
}
