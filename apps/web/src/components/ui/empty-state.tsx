export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-1 rounded-md border border-dashed border-neutral-200 p-8 text-center">
      <p className="text-sm font-medium text-neutral-800">{title}</p>
      {description ? <p className="text-sm text-neutral-600">{description}</p> : null}
    </div>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 p-6 text-sm text-neutral-600">
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-200 border-t-testron-blue-500"
      />
      {label}
    </div>
  );
}
