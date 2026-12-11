import { useEffect, useState } from "react";

/** Same `matchMedia("(prefers-reduced-motion: reduce)")` pattern already used by the extruder
 *  illustration (testron-extruder.tsx), extracted here so the dashboard's chart entrance and any
 *  future JS-driven animation can respect it too — Recharts' own `isAnimationActive` prop has no
 *  CSS equivalent, so `prefers-reduced-motion` must be read in JS for it specifically. */
export function usePrefersReducedMotion(): boolean {
  const supported = typeof window !== "undefined" && typeof window.matchMedia === "function";
  const [reduced, setReduced] = useState(() => supported && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (!supported) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [supported]);

  return reduced;
}
