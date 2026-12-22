import type { ReactNode } from "react";

export function PageHeading({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-neutral-200 pb-3">
      <div className="min-w-0">
        <h1 className="text-base font-semibold text-neutral-800">{title}</h1>
        {description ? <p className="mt-0.5 text-sm text-neutral-600">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}
