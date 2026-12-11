/**
 * FE-DS.2B migration: official Radix `Avatar` primitive (`Root` + `Fallback`). `Image` is not
 * used — the app has no profile-photo upload anywhere (confirmed via grep), so there is nothing
 * for Radix's image-load-failure handling to add here; `Fallback` alone (always rendering the
 * initials) is the correct, honest use of the primitive rather than wiring an `Image` that would
 * never resolve. Public API (`name`, `size`) unchanged. Restyled with the semantic `primary`
 * token (was the literal `testron-blue-600`).
 */
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/cn";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <AvatarPrimitive.Root
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground",
        size === "sm" ? "h-6 w-6 text-[10px]" : size === "lg" ? "h-14 w-14 text-base" : "h-8 w-8 text-xs",
      )}
    >
      <AvatarPrimitive.Fallback>{initials(name)}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
