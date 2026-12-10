/**
 * Reusable empty-state line-art illustrations (FE-DS.2A vector-first standard). Each variant
 * is a self-contained, locally-hosted SVG — no external asset requests. Stroke uses
 * `currentColor` so a wrapping `text-muted-foreground` (the convention used below and in the
 * preview) drives color and the illustration follows light/dark automatically, the same way
 * every other themed element on the page does. These are conceptual UI assets, not literal
 * screenshots of application states — three representative variants are implemented; the
 * remaining ones the owner listed (no documents, no quotations, access-restricted) follow the
 * same 120x120, 1.5-stroke, rounded-line convention when a module needs them.
 */
export type EmptyStateVariant = "no-results" | "no-follow-ups" | "success";

const titles: Record<EmptyStateVariant, string> = {
  "no-results": "No results found",
  "no-follow-ups": "No pending follow-ups",
  success: "Action completed successfully",
};

export function EmptyStateIllustration({
  variant,
  className,
}: {
  variant: EmptyStateVariant;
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
      {variant === "no-results" && (
        <>
          <circle cx="52" cy="52" r="28" opacity="0.5" />
          <line x1="72" y1="72" x2="94" y2="94" />
          <line x1="42" y1="52" x2="62" y2="52" opacity="0.35" />
        </>
      )}
      {variant === "no-follow-ups" && (
        <>
          <rect x="28" y="24" width="64" height="76" rx="6" opacity="0.5" />
          <line x1="40" y1="16" x2="40" y2="32" />
          <line x1="80" y1="16" x2="80" y2="32" />
          <line x1="40" y1="56" x2="80" y2="56" opacity="0.35" />
          <path d="M44 76l10 10 20 -22" opacity="0.7" />
        </>
      )}
      {variant === "success" && (
        <>
          <circle cx="60" cy="60" r="34" opacity="0.5" />
          <path d="M44 61l12 12 22 -26" />
        </>
      )}
    </svg>
  );
}
