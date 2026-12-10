/**
 * Design Vision Prototype B — Premium login concept (dev-preview only). Visual direction: the
 * owner-supplied login SVG reference (download.svg) — a navy/cyan engineering side panel with a
 * conceptual machinery illustration and brand messaging, paired with a restrained, focused auth
 * form on the right. Used as a reference for proportion and mood, not copied verbatim. Does not
 * alter the real login page or auth logic (apps/web/src/pages/login-page.tsx is untouched).
 */
import { Eye } from "lucide-react";

export function LoginPrototype() {
  return (
    <div className="flex h-[480px] overflow-hidden rounded-xl border border-border shadow-elevated">
      {/* Brand / illustration panel */}
      <div
        className="relative hidden w-[360px] shrink-0 flex-col justify-between overflow-hidden p-8 text-white md:flex"
        style={{
          background: "linear-gradient(135deg, #0F2941 0%, #143F5F 100%)",
        }}
      >
        {/* subtle grid overlay, matches the reference SVG's pattern concept */}
        <svg className="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden="true">
          <defs>
            <pattern id="proto-login-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M28 0H0V28" fill="none" stroke="#7DD3FC" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#proto-login-grid)" />
        </svg>

        <div className="relative">
          <div className="text-page-heading font-heading tracking-tight">TESTRON</div>
          <div className="text-supporting font-supporting tracking-[0.2em] text-[#7DD3FC]">ENGINEERING</div>
        </div>

        {/* Abstract machinery cross-section illustration — line art, not a literal technical drawing */}
        <svg viewBox="0 0 220 160" className="relative my-6 h-32 w-full" aria-hidden="true">
          <g stroke="#7DD3FC" strokeWidth="1.3" fill="#38BDF8" fillOpacity="0.045">
            <rect x="20" y="120" width="180" height="10" rx="2" />
            <circle cx="70" cy="90" r="34" />
            <circle cx="70" cy="90" r="6" fill="#7DD3FC" fillOpacity="0.3" />
            {Array.from({ length: 10 }).map((_, i) => {
              const a = (i * Math.PI) / 5;
              return (
                <line
                  key={i}
                  x1={70 + Math.cos(a) * 34}
                  y1={90 + Math.sin(a) * 34}
                  x2={70 + Math.cos(a) * 40}
                  y2={90 + Math.sin(a) * 40}
                />
              );
            })}
            <path d="M120 60 L160 60 L150 90 L130 90 Z" />
            <rect x="130" y="90" width="60" height="26" rx="3" />
            <line x1="145" y1="90" x2="145" y2="116" opacity="0.5" />
            <line x1="160" y1="90" x2="160" y2="116" opacity="0.5" />
            <line x1="175" y1="90" x2="175" y2="116" opacity="0.5" />
            <path d="M5 95 L20 95" strokeDasharray="2 3" opacity="0.6" />
          </g>
        </svg>

        <div className="relative space-y-3">
          <p className="text-section-heading font-section leading-snug">
            Engineering excellence.
            <br />
            Connected operations.
          </p>
          <p className="text-supporting font-supporting text-[#A5C7DE]">
            One workspace for your entire business.
          </p>
          <p className="text-supporting font-supporting text-[#A5C7DE]/70 pt-6 border-t border-white/10">
            TESTRON ONE · Enterprise workspace
          </p>
        </div>
      </div>

      {/* Auth form */}
      <div className="flex flex-1 flex-col justify-center bg-background px-10">
        <div className="mx-auto w-full max-w-[280px] space-y-5">
          <div>
            <h1 className="text-page-heading font-heading">Welcome back</h1>
            <p className="text-supporting font-supporting text-muted-foreground mt-1">
              Sign in to your Testron ONE workspace.
            </p>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-label font-label">Email address</label>
              <input
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-table font-table placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="name@company.com"
                readOnly
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-label font-label">Password</label>
              <div className="relative">
                <input
                  type="password"
                  className="w-full rounded-md border border-input bg-card px-3 py-2 pr-9 text-table font-table placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Enter your password"
                  readOnly
                />
                <Eye className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              </div>
            </div>
          </div>
          <button
            type="button"
            className="w-full rounded-md bg-primary py-2 text-button font-button text-primary-foreground transition-transform duration-[var(--motion-duration-press)] active:scale-[0.98]"
          >
            Sign in
          </button>
          <p className="text-center text-label font-label text-link-foreground">Forgot password?</p>
        </div>
      </div>
    </div>
  );
}
