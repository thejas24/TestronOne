# FE-DS.2B Carry-Forward Findings

Record only — per the FE-DS.2B brief, these are not implemented in this sprint.
FE-DS.2B's scope was shared-component migration; none of the below is a shared
UI primitive, so each stays out of scope until its own named sprint.

## FE-DS.2C (shell/auth/profile presentation)

- Replace placeholder text logos with real Testron SVG branding.
- Refine the split-screen auth layout; improve engineering-illustration
  prominence on the login/auth pages.
- Preserve all existing auth workflows exactly (no behavior change, visual
  only).
- Apply consistent sidebar/header styling once the shell gets its own
  presentation pass (today's shell only received the FE-DS.2B touches
  documented in SESSION_HANDOVER.md: the theme-toggle tooltip, the
  user-menu dropdown/dialog migration, and the logout dialog's new
  description text — not a redesign).
- **Owner-approved reference assets**: the project owner has approved the
  exact split-screen login composition and an animated twin-screw-extruder
  illustration (co-rotating screws, feed/hopper particle animation,
  melt-flow die lines, all `prefers-reduced-motion`-aware) supplied as
  `Testron-ONE-Animated-Login-Assets.zip` (a self-contained inline SVG plus
  a static HTML preview harness; no build dependency). This is reference
  material for FE-DS.2C's login-page visual work — recorded here per the
  owner's instruction, untouched beyond this record until FE-DS.2C starts.
- **Priority: route-level code splitting.** FE-DS.2B's closure bundle
  measurement shows a single JS entry chunk carrying the large majority of
  shipped JS, and Vite's own build output warns it exceeds 500kB pre-gzip
  (see FE-DS-2B-Closure evidence for exact figures). Do this split (e.g.
  `React.lazy` per top-level route, the same DEV-guard-adjacent mechanism
  already used for the two dev-only pages, applied to real routes) before
  FE-DS.3 adds Recharts or another sizeable module — doing it after would
  make the same refactor larger and riskier to land safely.

## FE-DS.3 (dashboard)

- Restore the backend-available won/lost-this-month metrics to the real
  dashboard (the data already exists in `DashboardStats.managerKpis`, per
  `apps/web/src/test/fixtures.ts`'s `dashboardFixture` — this is a frontend
  gap, not a missing backend capability).
- Add an actual open-leads preview, plus follow-up and recent-activity
  sections, backed by real data, not placeholder text.
- Every status must appear in chart legends; exclude won/lost from
  "open leads" lists (they are not open).
- Choose KPI icons that are meaningful per metric, not generic.
- Do not assume a single currency when aggregating mixed-currency figures —
  show the mix or label it explicitly.
- Distinguish working drill-down links from "Coming Soon" placeholders so a
  user never clicks a dead link expecting a real one.

## FE-0.3B and beyond (Leads, Reminders, Masters, Quotations, Reports, Users)

- Each list/table view needs fully functional search, filters, sorting,
  pagination, and bulk actions — not the static demonstration tables shown
  in the FE-DS.2A/2B dev-only prototypes.
- Preview panes and drawers must be keyboard-accessible (the production
  `Dialog`/`DropdownMenu` migrated this sprint give a working accessible
  baseline to build those on, but the drawers themselves do not exist yet).
- Support compact/comfortable density options.
- **The current prototype controls are not evidence that these production
  features already exist.** Every prototype (`components/prototypes/`,
  `/dev/design-vision`) is dev-only, synthetic-data, and excluded from the
  production bundle (verified in FE-DS.2B's build-artifact check) — it
  demonstrates a visual direction only, never functioning search/filter/
  pagination/bulk-action logic.

## Typography tokens defined but not yet adopted

FE-DS.2B added letter-spacing to every typography token in
`apps/web/src/styles/index.css` (`--text-*--letter-spacing`). Verified live
in the browser, confirmed to generate the intended font-size, font-weight,
line-height AND letter-spacing exactly as declared, for the four tokens real
shipped components currently use: `card-heading` (15px / 600 / 19.5px line
height / -0.075px letter spacing), `table` (13.5px / 475 / 18.9px /
0.03375px), `label` (13.5px / 550 / 17.55px / 0.0675px), `button` (13.5px /
600 / 16.2px / 0.03375px) — via `Card`, `StatusBadge`/table content, and
`Button`.

The remaining six tokens (`page-heading`, `section-heading`, `kpi`, `nav`,
`body`, `supporting`) are correctly defined as CSS custom properties, but
**their Tailwind utility classes are not currently emitted anywhere** — not
in production, and (root-caused this closure) not even in the
`/dev/design-system` preview page itself. Confirmed cause: Tailwind v4's
content-based detection only generates a utility class when it finds that
class used in a scanned source file. `dev-design-system-page.tsx` is
deliberately excluded from that scan (`@source not`, added for the
production CSS-size budget, since none of its utility-only classes should
ship), and these six tokens are used nowhere else in the app yet —
`dashboard-page.tsx` and `shell.tsx` still use ad hoc Tailwind classes for
headings/KPIs instead of these named tokens. So Tailwind correctly never
generates them, in production or in the dev preview — exactly how
`@source not` is supposed to behave for a class with zero non-excluded
consumers. This is not a flaw in the token values themselves (each is
still a correctly-reasoned, size-appropriate letter-spacing figure); it
means the tokens are reference-only until a real component adopts them.

Adopting them is dashboard/shell presentation work (FE-DS.2C/FE-DS.3), not
a shared-component change, so it stays for those sprints rather than being
done here. **When FE-DS.2C/FE-DS.3 adopts any of these six tokens into a
real component, re-verify it live in the browser at that point** —
`@source not` means a class only proves itself once it has a real,
non-excluded consumer.

## Production source maps

FE-DS.2B's dev-isolation check found the production JS sourcemap
(`dist/assets/index-*.js.map`) contains one `sourcesContent` match for
`router.tsx`'s own source text, including the comment referencing the
DEV-guarded dynamic imports of the two dev-only pages. This is the
sourcemap's standard verbatim embedding of original source text for
devtools debugging — inert text, never executed, and distinct from an
actual code leak (confirmed separately: no dev-page JS chunk is emitted,
and grepping every shipped `.html`/`.js`/`.css` for dev-page/prototype
symbol names returns zero matches). The distinction matters for deployment
policy: a sourcemap is source code in a different format, not safe to serve
publicly by default, regardless of this specific finding being harmless.
**Plan** (record only — no deployment change made this sprint, since
deployment configuration is out of scope here): keep production sourcemaps
generated (useful for crash/error-stack symbolication) but hosted privately
— e.g. uploaded to an error-tracking service or kept in CI artifacts — rather
than published alongside the public `dist/` bundle, once a real deployment
pipeline exists.
