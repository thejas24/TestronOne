function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={
        size === "sm"
          ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-testron-blue-600 text-[10px] font-semibold text-neutral-0"
          : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-testron-blue-600 text-xs font-semibold text-neutral-0"
      }
    >
      {initials(name)}
    </span>
  );
}
