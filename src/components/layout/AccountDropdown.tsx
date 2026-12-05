"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Building2, LayoutDashboard, LogOut, Settings, UserRound } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Avatar } from "@/components/ui/Avatar";

export function AccountDropdown({
  name,
  username,
  avatar,
  onboarded,
}: {
  name: string;
  username: string | null;
  avatar: string | null;
  onboarded: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-fg-muted transition-colors hover:bg-fg/[0.06] hover:text-fg";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm transition-colors hover:bg-fg/[0.07]"
      >
        <Avatar name={name} src={avatar} className="size-8" />
        <span className="hidden max-w-32 truncate sm:block">{name}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="glass absolute right-0 top-[calc(100%+0.6rem)] w-60 origin-top-right rounded-2xl p-2 shadow-[0_20px_60px_-20px_rgb(0_0_0/0.8)]"
          >
            <Link role="menuitem" href={onboarded ? "/dashboard" : "/onboarding"} className={item} onClick={() => setOpen(false)}>
              <LayoutDashboard className="size-4" aria-hidden /> {onboarded ? "Dashboard" : "Finish setting up"}
            </Link>
            {username && (
              <Link role="menuitem" href={`/u/${username}`} className={item} onClick={() => setOpen(false)}>
                <UserRound className="size-4" aria-hidden /> Public profile
              </Link>
            )}
            {onboarded && (
              <Link role="menuitem" href="/studio" className={item} onClick={() => setOpen(false)}>
                <Building2 className="size-4" aria-hidden /> Employer Studio
              </Link>
            )}
            <Link role="menuitem" href="/dashboard/settings" className={item} onClick={() => setOpen(false)}>
              <Settings className="size-4" aria-hidden /> Settings
            </Link>
            <form action={signOut} className="mt-1 border-t border-line pt-1">
              <button role="menuitem" type="submit" className={`${item} w-full`}>
                <LogOut className="size-4" aria-hidden /> Log out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
