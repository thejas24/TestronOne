/**
 * FE-DS.2C.1: the owner-approved animated twin-screw extruder artwork
 * (Testron-ONE-Animated-Login-Assets.zip), served from `apps/web/public/` via the same static
 * passthrough convention already used for `testron-logo.svg` (confirmed via brand-header.tsx)
 * rather than re-typed as inline JSX — the two shipped files
 * (`testron-extruder-running.svg` / `testron-extruder-static.svg`) are the owner-approved
 * artwork verbatim, so copying them byte-for-byte avoids any risk of a transcription error in
 * their fairly dense path geometry.
 *
 * Per the asset package's own integration note: an externally-embedded `<img src="...svg">`
 * cannot have its internal CSS driven by the parent page (a browser security/isolation
 * boundary, not a framework limitation) — so "pause" here is NOT attempting to toggle a class
 * inside the embedded SVG from outside. Instead it swaps `src` to the static file, which is
 * the exact same artwork with its `<style>` block (and therefore all three CSS animations)
 * removed entirely — trivially correct, and immune to that boundary.
 *
 * FE-DS.2C owner correction: the control was a visible text button beneath the artwork;
 * refined to a small, subtle Lucide play/pause icon button overlaid on the artwork itself (an
 * accessible name + a visible Tooltip on hover/focus carry the same copy the text button used
 * to show directly), so the illustration itself reads as more prominent.
 */
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const RUNNING_SRC = "/testron-extruder-running.svg";
const STATIC_SRC = "/testron-extruder-static.svg";

function usePrefersReducedMotion() {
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

export function TestronExtruder({ className }: { className?: string }) {
  const reducedMotion = usePrefersReducedMotion();
  // Manually paused by the user, independent of (and on top of) the system reduced-motion
  // preference, which always wins regardless of this toggle.
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const paused = reducedMotion || manuallyPaused;
  const label = reducedMotion ? "Motion reduced by system" : manuallyPaused ? "Play illustration" : "Pause illustration";

  return (
    <div className="relative">
      <img src={paused ? STATIC_SRC : RUNNING_SRC} alt="" className={className} width={640} height={270} />
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => setManuallyPaused((v) => !v)}
            disabled={reducedMotion}
            aria-pressed={paused}
            aria-label={label}
            className="absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors duration-[var(--motion-duration-hover)] hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-testron-blue-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </div>
  );
}
