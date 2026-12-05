"use client";

import { useFormStatus } from "react-dom";

/** A submit button that disables itself while its form's server action runs. */
export function PendingButton({ children, pendingLabel, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={`disabled:opacity-60 ${className}`} {...rest}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
