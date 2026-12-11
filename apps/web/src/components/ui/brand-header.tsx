/**
 * Shared logo + title block for the login and password-related pages (correction 02).
 *
 * FE-DS.2C owner correction ("avoid unnecessary duplicate branding"): every current caller of
 * this component is now wrapped by AuthLayout, whose branding panel already shows the Testron
 * logo at the `lg` breakpoint and above — so showing it again right next to it on desktop reads
 * as a duplicate. The logo image is hidden at `lg+`; the "Testron ONE" text stays, as the
 * page's one `<h1>`, so the heading hierarchy (h1 here, h2 for each page's own "Welcome back" /
 * "Reset your password" / "Change your password") holds at every width, not only below `lg`
 * where AuthLayout's panel (and this logo) collapses away entirely.
 */
export function BrandHeader() {
  return (
    <div className="flex flex-col items-center gap-2">
      {/* 57.6px tall: correction 04 increased from 48px (20% increase) */}
      <img src="/testron-logo.svg" alt="Testron" className="h-[57.6px] w-auto lg:hidden" />
      <h1 className="text-base font-semibold text-neutral-800">Testron ONE</h1>
    </div>
  );
}
