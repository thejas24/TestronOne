import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** One record of a staff list on a phone (SPEC-0009-ADD-001 R3): a title line with an optional
 *  badge, then label/value pairs. Empty values are left out. */
export function RecordCard({ title, badge, fields, onClick, className }: {
  title: ReactNode;
  badge?: ReactNode;
  fields: Array<[label: string, value: ReactNode]>;
  onClick?: () => void;
  className?: string;
}) {
  const shown = fields.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <li className={cn("rounded-lg border border-border bg-card p-3", onClick ? "cursor-pointer hover:bg-accent/40" : null, className)} onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-table font-medium">{title}</div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      {shown.length ? (
        <dl className="mt-2 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-table">
          {shown.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}

export function RecordCardList({ label, children }: { label: string; children: ReactNode }) {
  return <ul aria-label={label} className="flex flex-col gap-2">{children}</ul>;
}
