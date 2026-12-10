/**
 * Engineering-specific illustration concepts (FE-DS.2A vector-first standard). Simplified,
 * line-art UI glyphs for future module landing pages / empty states — explicitly conceptual,
 * not technical engineering drawings (no dimensions, tolerances or accurate part geometry).
 * Same convention as empty-state-illustration.tsx: 120x120 viewBox, 1.5 stroke, currentColor,
 * light/dark via the wrapping text color, with a subtle `currentColor` tonal fill (6% opacity)
 * on the main housing shapes for depth — never a hardcoded hex, so it stays theme-aware.
 *
 * Independent-audit correction: the previous extruder/gearbox concepts were two bare circles and
 * a plain rectangle grid — visually indistinguishable from an enlarged generic icon. These
 * versions add recognizable, construction-specific detail (hopper, helical screw-flight hint,
 * drive/motor block, die/output flow lines for the extruder; a housing with mounting bolts, two
 * gears actually drawn with teeth, and input/output shaft stubs for the gearbox) while staying
 * deliberately simplified line art, not literal engineering drawings. Two representative variants
 * are implemented (extruder, gearbox); the rest of the owner's list (screw element/shaft, modular
 * barrel, spare parts, inventory/packaging, quality inspection, dispatch/service) follow the same
 * convention when a module needs them — not built speculatively ahead of FE-0.3B+ scope.
 */
export type EngineeringIllustrationVariant = "extruder" | "gearbox";

const titles: Record<EngineeringIllustrationVariant, string> = {
  extruder: "Twin-screw extruder (concept)",
  gearbox: "Gearbox (concept)",
};

export function EngineeringIllustration({
  variant,
  className,
}: {
  variant: EngineeringIllustrationVariant;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={titles[variant]}
    >
      <title>{titles[variant]}</title>
      {variant === "extruder" && (
        <>
          {/* base plate */}
          <line x1="10" y1="92" x2="110" y2="92" opacity="0.3" />
          <line x1="20" y1="92" x2="20" y2="98" opacity="0.3" />
          <line x1="100" y1="92" x2="100" y2="98" opacity="0.3" />
          {/* hopper */}
          <path d="M26 30 L46 30 L42 46 L30 46 Z" fill="currentColor" fillOpacity="0.06" />
          {/* barrel */}
          <rect x="18" y="46" width="62" height="22" rx="4" fill="currentColor" fillOpacity="0.06" />
          {/* helical screw-flight hint inside barrel */}
          <path d="M26 68 L34 46 M40 68 L48 46 M54 68 L62 46 M68 68 L76 46" opacity="0.4" />
          {/* drive / motor block */}
          <rect x="82" y="40" width="20" height="34" rx="3" fill="currentColor" fillOpacity="0.1" />
          <line x1="88" y1="48" x2="96" y2="48" opacity="0.5" />
          <line x1="88" y1="57" x2="96" y2="57" opacity="0.5" />
          <line x1="88" y1="66" x2="96" y2="66" opacity="0.5" />
          {/* die / output + flow lines */}
          <path d="M18 50 L8 50 L8 64 L18 64" />
          <line x1="2" y1="54" x2="6" y2="54" opacity="0.5" />
          <line x1="2" y1="60" x2="6" y2="60" opacity="0.5" />
        </>
      )}
      {variant === "gearbox" && (
        <>
          {/* housing */}
          <rect x="22" y="26" width="76" height="68" rx="8" fill="currentColor" fillOpacity="0.05" />
          {/* mounting bolts */}
          <circle cx="30" cy="34" r="2.2" fill="currentColor" />
          <circle cx="90" cy="34" r="2.2" fill="currentColor" />
          <circle cx="30" cy="86" r="2.2" fill="currentColor" />
          <circle cx="90" cy="86" r="2.2" fill="currentColor" />
          {/* driven gear (large, drawn with teeth) */}
          <g>
            <circle cx="48" cy="60" r="18" fill="currentColor" fillOpacity="0.08" />
            <circle cx="48" cy="60" r="18" />
            <circle cx="48" cy="60" r="5" />
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i * Math.PI) / 4;
              const x1 = 48 + Math.cos(a) * 18;
              const y1 = 60 + Math.sin(a) * 18;
              const x2 = 48 + Math.cos(a) * 21.5;
              const y2 = 60 + Math.sin(a) * 21.5;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
            })}
          </g>
          {/* driving gear (small, meshed, drawn with teeth) */}
          <g>
            <circle cx="78" cy="42" r="10" fill="currentColor" fillOpacity="0.08" />
            <circle cx="78" cy="42" r="10" />
            <circle cx="78" cy="42" r="3" />
            {Array.from({ length: 6 }).map((_, i) => {
              const a = (i * Math.PI) / 3;
              const x1 = 78 + Math.cos(a) * 10;
              const y1 = 42 + Math.sin(a) * 10;
              const x2 = 78 + Math.cos(a) * 13;
              const y2 = 42 + Math.sin(a) * 13;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
            })}
          </g>
          {/* input / output shaft stubs */}
          <line x1="10" y1="60" x2="22" y2="60" opacity="0.6" />
          <line x1="78" y1="20" x2="78" y2="28" opacity="0.6" />
        </>
      )}
    </svg>
  );
}
