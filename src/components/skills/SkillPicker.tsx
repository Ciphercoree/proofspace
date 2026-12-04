"use client";

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { Catalog } from "@/lib/data/catalog";

/**
 * Searchable, category-filtered skill selector. Emits one hidden
 * <input name={name}> per selected skill so it works inside plain forms.
 */
export function SkillPicker({
  catalog,
  name = "skills",
  max = 15,
  initial = [],
  exclude = [],
  onChange,
}: {
  catalog: Catalog;
  name?: string;
  max?: number;
  initial?: string[];
  exclude?: string[];
  onChange?: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<number | "all">("all");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.skills.filter(
      (s) => !exclude.includes(s.id) && (cat === "all" || s.category_id === cat) && (!q || s.name.toLowerCase().includes(q)),
    );
  }, [catalog.skills, query, cat, exclude]);

  const toggle = (id: string) => {
    setSelected((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= max ? cur : [...cur, id];
      onChange?.(next);
      return next;
    });
  };

  if (!catalog.skills.length) {
    return <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-fg-faint">The skill catalogue isn’t available right now.</p>;
  }

  return (
    <div>
      {selected.map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-fg-faint" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search skills"
          aria-label="Search skills"
          className="field pl-11"
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        {[{ id: "all" as const, name: "All" }, ...catalog.categories].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cat === c.id}
            onClick={() => setCat(c.id)}
            className={`rounded-full px-3 py-1.5 text-xs transition-colors ${cat === c.id ? "bg-fg text-bg" : "bg-fg/[0.06] text-fg-muted hover:text-fg"}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <ul className="mt-4 flex max-h-72 flex-wrap content-start gap-2 overflow-y-auto pr-1" aria-label="Skills">
        {visible.map((s) => {
          const on = selected.includes(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s.id)}
                disabled={!on && selected.length >= max}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-all disabled:opacity-40 ${
                  on ? "border-volt bg-volt/15 text-fg" : "border-line-strong text-fg-muted hover:border-fg/50 hover:text-fg"
                }`}
              >
                {on && <Check className="size-3.5 text-volt-bright" aria-hidden />}
                {s.name}
              </button>
            </li>
          );
        })}
        {!visible.length && <li className="text-sm text-fg-faint">No skills match “{query}”.</li>}
      </ul>
      <p className="mt-3 font-mono text-xs text-fg-faint" aria-live="polite">
        {selected.length} of {max} selected
      </p>
    </div>
  );
}
