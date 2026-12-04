import { SkillConstellation } from "@/components/visuals/SkillConstellation";
import { supabaseConfigured } from "@/lib/supabase/env";
import { AlertTriangle } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-[100svh] lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col justify-center px-5 pb-16 pt-32 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          {!supabaseConfigured && (
            <p className="mb-8 flex gap-3 rounded-2xl border border-warn/40 bg-warn/[0.07] p-4 text-sm text-fg-muted">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
              Accounts aren’t connected on this deployment yet, so these forms can’t create or sign in to accounts.
            </p>
          )}
          {children}
        </div>
      </div>
      <aside aria-hidden className="relative hidden overflow-hidden border-l border-line bg-bg-sunken lg:block">
        <div className="glow absolute left-1/2 top-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 opacity-50" />
        <div className="absolute inset-0">
          <SkillConstellation />
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg-sunken via-bg-sunken/80 to-transparent p-12">
          <p className="font-display text-4xl font-bold leading-tight tracking-tight">
            Every skill, <span className="text-volt-bright">backed by work.</span>
          </p>
          <p className="mt-3 max-w-sm text-fg-muted">Claims are shown as claims. Evidence is shown as evidence. You always know which is which.</p>
        </div>
      </aside>
    </div>
  );
}
