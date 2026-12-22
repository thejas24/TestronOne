import { useSyncExternalStore } from "react";

/** Below 768 px (Tailwind `md`) the staff lists show cards instead of tables (SPEC-0009-ADD-001 R3).
 *  Rendering one or the other, rather than both hidden by CSS, keeps each record once in the
 *  accessibility tree. Without matchMedia (tests, old browsers) the table is used. */
const QUERY = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener?.("change", onChange);
  return () => media.removeEventListener?.("change", onChange);
}

const read = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;

export function useNarrowScreen(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
