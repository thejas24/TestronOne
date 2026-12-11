/**
 * FE-DS.2C.1: shared split-screen shell for every authentication page (login, forgot password,
 * forced/voluntary change password). Wraps each page's existing form content unchanged — no
 * form, API, validation, routing or session behavior lives here, only the surrounding visual
 * composition. The branding panel is the owner-approved reference composition (dark
 * engineering-blue panel, subtle technical grid, the real Testron SVG logo, the animated
 * extruder illustration, and the approved heading); it collapses away below `lg` so small
 * screens get the existing single light-panel form, full width, exactly as before this sprint —
 * a fallback, not a redesign of the composition itself.
 *
 * FE-DS.2C owner corrections applied here: dropped the separate "ENGINEERING" wordmark next to
 * the logo and the "One workspace for your entire business." tagline (both read as duplicate
 * branding alongside the logo itself and the heading); kept the logo artwork completely
 * untouched and the "Engineering excellence. / Connected operations." heading; widened the
 * panel from ~42% (capped at 480px, which read small on wide screens) to 46% of the viewport
 * with no cap, closer to the approved 45–48/52–55 split; the extruder no longer shares the
 * panel with a wordmark row or a tagline, so it reads larger within the same panel; and the
 * grid background's line opacity was raised slightly so it stays visible against the
 * illustration instead of only being noticeable at the panel's bare edges.
 *
 * FE-DS.2C owner correction (login-page-only logo size): the logo's rendered size is now an
 * optional `logoClassName` override (default unchanged, h-14 — the size forgot-password and
 * change-password still use) so login-page.tsx alone can request a larger one (2x, h-28) without
 * affecting the other two pages, which the owner's request explicitly scoped to "login page
 * only." Aspect ratio is untouched either way (`w-auto`, same artwork file).
 */
import type { ReactNode } from "react";
import { TestronExtruder } from "@/components/illustrations/testron-extruder";

export function AuthLayout({ children, logoClassName = "h-14" }: { children: ReactNode; logoClassName?: string }) {
  return (
    <main className="flex min-h-screen bg-background">
      <div
        className="relative hidden w-[46%] flex-col justify-between overflow-hidden p-10 text-white lg:flex"
        style={{
          backgroundColor: "var(--color-testron-blue-900)",
          backgroundImage:
            "linear-gradient(135deg, var(--color-testron-blue-900), var(--color-testron-blue-700)), repeating-linear-gradient(0deg, rgba(125,211,252,.18) 0 1px, transparent 1px 28px), repeating-linear-gradient(90deg, rgba(125,211,252,.18) 0 1px, transparent 1px 28px)",
          backgroundBlendMode: "normal, screen, screen",
        }}
      >
        <img src="/testron-logo.svg" alt="Testron" className={`${logoClassName} w-auto self-start`} />

        <TestronExtruder className="w-full max-w-xl self-center" />

        <h2 className="text-page-heading font-heading text-white">
          Engineering excellence.
          <br />
          Connected operations.
        </h2>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}
