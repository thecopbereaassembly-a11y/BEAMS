"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A dropdown where you can tick one or more roles. The ticked boxes are real
 * form inputs (name="role_keys"), kept in the page even while the list is
 * closed, so they're submitted with the form.
 */
export function RolePicker({
  roles,
  name = "role_keys",
}: {
  roles: { key: string; name: string }[];
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const wrapper = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Close when tapping/clicking outside, or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (key: string) =>
    setSelected((s) =>
      s.includes(key) ? s.filter((k) => k !== key) : [...s, key],
    );

  // Show the choices in the same order as the list.
  const chosen = roles.filter((r) => selected.includes(r.key));

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
      >
        <span
          className={cn(
            "min-w-0 truncate",
            chosen.length === 0 && "text-muted-foreground",
          )}
        >
          {chosen.length === 0
            ? "None — just Member"
            : chosen.length <= 2
              ? chosen.map((r) => r.name).join(", ")
              : `${chosen.length} roles selected`}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      <div
        id={listId}
        role="group"
        aria-label="Roles"
        hidden={!open}
        // Opens in place (pushing the rest of the form down) rather than
        // floating, so it never hangs off the bottom of the page on phones.
        className="mt-1 rounded-md border bg-card shadow-sm"
      >
        <ul className="max-h-64 overflow-y-auto overscroll-contain py-1">
          {roles.map((r) => {
            const isOn = selected.includes(r.key);
            return (
              <li key={r.key}>
                <label
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-muted",
                    isOn && "bg-primary/5 font-medium",
                  )}
                >
                  <input
                    type="checkbox"
                    name={name}
                    value={r.key}
                    checked={isOn}
                    onChange={() => toggle(r.key)}
                    className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                  />
                  <span className="flex-1">{r.name}</span>
                  {isOn && (
                    <Check aria-hidden className="h-4 w-4 text-primary" />
                  )}
                </label>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
          <button
            type="button"
            onClick={() => setSelected([])}
            disabled={selected.length === 0}
            className="min-h-9 text-sm text-muted-foreground hover:underline disabled:opacity-40"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>

      {chosen.length > 0 && !open && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Selected roles">
          {chosen.map((r) => (
            <li
              key={r.key}
              className="flex items-center gap-1 rounded-full bg-primary/10 py-1 pl-3 pr-1 text-xs font-medium text-primary"
            >
              {r.name}
              <button
                type="button"
                onClick={() => toggle(r.key)}
                aria-label={`Remove ${r.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary/15"
              >
                <X aria-hidden className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
