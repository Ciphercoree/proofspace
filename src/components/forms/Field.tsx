import { useId } from "react";

type Common = { label: string; name: string; error?: string; hint?: string; optional?: boolean };

export function Field({
  label,
  name,
  error,
  hint,
  optional,
  children,
}: Common & { children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string; name: string }) => React.ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-fg-faint">Optional</span>}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy, name })}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-fg-faint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Off-screen field that only bots fill in. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
