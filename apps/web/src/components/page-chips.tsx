import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** SPEC-0017-ADD-006: a muted note with an icon (company and lead pages). */
export function Notice({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <p className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-table text-muted-foreground"><Icon className="mt-0.5 size-4 shrink-0" aria-hidden />{children}</p>;
}

/** One icon + value item in a page header's summary row. Render inside a <ul>. */
export function Chip({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-1.5" title={label}>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">{label}: </span>
      <span className="min-w-0 truncate">{children}</span>
    </li>
  );
}
