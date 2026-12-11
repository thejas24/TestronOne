# Testron ONE — Frontend Design System Standard

Status: established by FE-DS.2A/2B/2C/DS.3, verified by FE-DS.4 (2026-12-11), and documentation
corrected per FE-DS.4's independent review round 2 (91/100, approved in principle). **FE-DS.4 is
not yet independently closed** — this document and its evidence package await final acceptance.
Scope: this is an implementation reference for every future frontend module (starting with
FE-0.3B — Leads and Reminders). It documents what is **already built and in use**, distinguished
from what is **a required pattern for new modules that does not exist as a component yet**. Do
not treat this document as authorization to build any of the "planned" items now — each module
sprint still needs its own owner approval.

## 1. Component architecture (implemented)

- **shadcn/ui, "New York" style, Radix UI primitives**, not Base UI (owner decision, FE-DS.1;
  confirmed by `apps/web/components.json`'s `"style": "new-york"`). Components live in
  `apps/web/src/components/ui/` as plain, owned source files (the shadcn model: copy in, then
  edit), not an installed component library — so every one of them may be read and changed
  directly rather than patched around.
- Implemented today: `Button`, `Input`, `Label`, `Card`, `Dialog` (Radix `Dialog` + a
  `description`/`restoreFocusRef` wrapper), `AlertDialog`, `DropdownMenu`, `Avatar`, `Separator`,
  `Tooltip`, `Breadcrumb`, `StatusBadge`, `Skeleton`, `EmptyState`, `PageHeading`, `BrandHeader`,
  and the chart primitives in `chart.tsx` (`ChartColorScope`, `ChartContainer`,
  `ChartTooltipContent`, `ChartLegendContent`, built on **Recharts** — retained, not a candidate
  for replacement).
- **Planned, not implemented** (do not build this sprint): a data `Table` component (§6), a
  `Kanban` board (§7), a filter/search bar, a pagination control (§8), a detail `Drawer`/side-panel
  (§9). See those sections for the conventions a future module's version of each must follow once
  a module sprint is approved to build it.
- New components for a future module go in that module's own folder
  (`apps/web/src/pages/<module>/` or a `components/<module>/` beside it), not into
  `components/ui/` unless they are truly cross-module primitives — keep `components/ui/` limited
  to generic, business-agnostic primitives, matching how it is used today.

## 2. Design vision — what must never be diluted

Minimalism in this product means restraint, not plainness. The following are the product's
identity and must be explicitly preserved by every future module, not merely "not contradicted":

- shadcn/ui "New York" + Radix UI primitive architecture (§1).
- Self-hosted Manrope typography (§3) — never swapped for a system font or a second typeface.
- A macOS-HIG-inspired sense of clarity and smooth, purposeful interaction — motion and spacing
  tokens (§12, §4) exist specifically to carry this, not to be skipped for a flatter, cheaper feel.
- The Testron engineering identity — the extruder/gearbox illustration language (§12) and the
  product's own blue brand palette (§4), not a generic SaaS look.
- Lucide React as the sole SVG icon library (§11).
- The locally-hosted, hand-built engineering SVG illustrations (§12) — never a stock illustration
  set or an AI-generated image asset.
- Sonner-based toast notifications via the existing `notify()` wrapper (§10) — confirmed installed
  (`apps/web/package.json`'s `"sonner"` dependency, wrapped by `lib/notify.ts`).
- Recharts for data visualization (§1) — the chart primitives in `chart.tsx` are the established
  pattern, not a stopgap to be replaced.
- CSS-first motion wherever a transition can be expressed in CSS (§12) — JavaScript-driven
  animation is the exception (two cases exist today: the extruder illustration and the dashboard
  chart's entrance), not the default approach.

**Minimalism must not become plainness.** A flat, borderless, shadowless surface is not itself a
requirement — it has been the default so far because most surfaces are large, low-density cards
and panels where a border reads as calmer than a shadow. Restrained semantic elevation (a subtle
shadow, not a decorative one) is appropriate for genuinely interactive overlays — hovering/open
menus, open dialogs, open drawers, and a card in an active/pressed state — where it communicates
"this is temporarily above the page," not for ordinary static content cards. The rule is to avoid
*excessive* or merely decorative shadows, not to avoid shadows altogether.

## 3. Typography

- **Manrope Variable**, self-hosted (`apps/web/src/styles/index.css`'s `@font-face` rules;
  `manrope-latin-wght` + `manrope-latin-ext-wght`), not a CDN font and not Inter — this replaced an
  earlier Inter Variable decision (FE-DS.2A supplemental). Never add a second typeface.
- Use the **named typography tokens**, never a raw `font-size`/`line-height`/`letter-spacing`
  triplet. Each token bundles all three as `--text-<name>`, `--text-<name>--line-height`,
  `--text-<name>--letter-spacing`, consumed via the matching Tailwind utility pair
  (`text-<name> font-<name>` — see any existing component for the pattern, e.g.
  `text-label font-label` in `dashboard-page.tsx`):

  | Token | Use |
  |---|---|
  | `page-heading` | Top-level page title (28px) |
  | `section-heading` | Card/section headings (19px) |
  | `kpi` | Large KPI figures (30px) |
  | `card-heading` | Card titles (15px) |
  | `nav` | Sidebar navigation items (14px) |
  | `body` | Default running text (14px) |
  | `table` | Table/data-row text (13.5px) |
  | `label` | Form labels, small metadata, badges (13.5px) |
  | `supporting` | Secondary/caption text (12px) |
  | `button` | Button label text (13.5px) |

  A new module needing a size this list doesn't cover is a signal to extend the token set in
  `index.css`, not to hardcode a one-off value.

## 4. Colour

- All colour in component code goes through the **semantic tokens** (`--color-foreground`,
  `--color-muted-foreground`, `--color-destructive`, `--color-sidebar`, `--color-chart-1..7`,
  etc.) defined in `index.css`, themselves derived from the raw palette
  (`--color-testron-blue-*`, `--color-neutral-*`, `--color-status-*`). Never reference a raw
  palette value or a hex code directly from a component — that is what breaks dark mode.
- Status/semantic colour pairs already follow a `*-foreground`/`*-surface`/`*-border` naming
  pattern (see `warning-foreground`/`warning-surface`/`warning-border` used by the entity
  selector's no-access state, and `success-foreground`/`danger-foreground` used by
  `DeltaIndicator`). Follow the same three-part naming for any new status colour rather than
  inventing a new naming scheme.
- Both light and dark values must be defined for any new semantic token (the existing tokens are
  — see `index.css`'s `:root` vs `.dark` blocks). A token with only one theme's value is a bug, not
  an acceptable shortcut.
- Spacing: Tailwind's default scale (`p-2`, `gap-3`, `space-y-1.5`, etc.) — no custom spacing
  tokens exist or are needed; keep using Tailwind's scale directly, as every existing component
  does.
- Radius: `--radius-sm` (4px), `--radius-md` (6px), `--radius-lg` (10px) — consumed via Tailwind's
  `rounded-sm`/`rounded-md`/`rounded-lg` (mapped from these variables). Cards and dialogs use `lg`;
  inputs, buttons and badges use `md`; small inline chips use `sm`. Do not introduce a fourth
  radius value without a documented reason.
- Elevation is expressed primarily through `border` + background surface tokens (`--color-card`,
  `--color-popover`) for static content — but restrained shadow elevation is the correct choice
  for genuinely interactive overlays (open menu, open dialog, open drawer, a pressed/active card),
  per §2. Don't add a decorative drop shadow to an ordinary static surface without a specific
  interaction reason.

## 5. Buttons and forms

- `Button` variants already cover `default`/`secondary`/`destructive`/`ghost` (see
  `button.tsx`) — a destructive action (delete, log out) always uses `variant="destructive"`, as
  the logout confirmation in `shell.tsx` does; never style a destructive button manually.
- Forms use `react-hook-form` + `zod` resolvers (see `login-page.tsx`/`change-password-page.tsx`
  for the pattern) with `Label`/`Input` pairs whose `htmlFor`/`id` are always wired — never an
  unlabeled input. Inline field errors render with `role="alert"` or an equivalent live region,
  matching the entity selector's `<p role="alert">` pattern.
- Icon-only buttons (`size="icon"`, used for sidebar collapse, theme toggle, user menu trigger)
  must always carry an `aria-label` describing the action in its *current* state, not just the
  icon's name (`"Expand sidebar"`/`"Collapse sidebar"`, not `"Sidebar"` — see `shell.tsx`).

## 6. Tables (planned — no implementation exists yet)

**Building a `Table` component is out of scope for this sprint.** These are the conventions it
must follow once a module sprint is approved to build one.

- Row text uses `text-table font-table`; a table's own title (if any) uses `card-heading`.
- **Density**: offer both a compact and a comfortable row height, not one fixed height —
  recommended defaults are **32–36px (compact)** and **44–48px (comfortable)**, matching common
  enterprise-table conventions. These are future implementation defaults, not a retrofit to any
  existing component.
- **Numerical alignment**: right-align numeric columns; use tabular figures (`font-variant-numeric:
  tabular-nums`, available on Manrope) so stacked numbers' digits line up vertically — never
  left-align a currency or count column.
- **Sticky headers** where a table can scroll vertically within its own container, so column
  identity stays visible on a long list.
- **Column overflow**: truncate a cell's content with an ellipsis and expose the full value via a
  native `title` attribute or a `Tooltip`, never silently clip text with no way to read it in full
  ("controlled overflow with an accessible full value," not uncontrolled wrapping or hard clipping).
- **Table-contained horizontal scroll**: a wide table scrolls within its own bounding box, never
  the whole page — keep the rest of the layout (page heading, filters) fixed in view.
- **Search, filter, sort, pagination**: see §8 — these are a table's own controls, not a separate
  concern bolted on afterward.
- **Row selection and bulk actions**: a selection checkbox column, and any resulting bulk action,
  must be permission-aware — a bulk action is only offered for rows the current user is actually
  authorized to act on (§18's entity/permission rule applies per-row, not just per-page).
- **Column visibility**: a user-toggleable column-visibility control is justified once a table has
  enough columns that some are commonly irrelevant to a given workflow — not a default requirement
  for every table.
- **Established planned approach**: **TanStack Table** (headless) is the recorded direction for an
  advanced data table, consistent with the project's existing TanStack Query usage and Radix-first
  architecture. **Verified against the actual dependency tree this round**: `@tanstack/react-table`
  (`^8.21.3`) is already present in `apps/web/package.json` and `package-lock.json`, and resolves
  cleanly (`npm ls @tanstack/react-table`) — it is an **installed dependency that is not yet used
  anywhere in source** (no file under `apps/web/src` imports it). Building a table with it is still
  out of scope for this sprint, but adopting it when that sprint comes does **not** require a
  new-dependency approval under §20, since nothing new would be installed — only its first actual
  use. Before relying on this, a future implementation sprint should still re-check the
  then-current `package.json`/lockfile rather than assuming this statement is still accurate.

## 7. Kanban (planned — no implementation exists yet)

**Do not implement a Kanban board or install a drag-and-drop package this sprint.** These are the
interaction standards it must follow once a module sprint is approved to build one.

- **Backend-validated status transitions**: a card's column (status) change is never trusted as
  final client-side — the backend must validate and confirm the transition is allowed before the
  UI treats it as committed (the same principle as the entity-switch rule in §18: the client
  proposes, the server decides).
- **Keyboard-accessible alternative to drag-and-drop**: every status change achievable by dragging
  a card must also be achievable without a mouse — e.g. a "Move to…" menu/shortcut on the card
  itself — since drag-and-drop interactions are not reliably keyboard- or screen-reader-operable on
  their own.
- **Permission-aware actions**: a column transition or card action is only offered if the current
  user is authorized to perform it, mirroring §6's row-level bulk-action rule.
- **Error handling and rollback**: an optimistic card move that the backend subsequently rejects
  must roll back to the card's previous column and surface the error (§10's notification pattern),
  never leave the UI showing a state the backend didn't actually accept.
- **Confirmation requirements**: a transition with real business consequence (e.g. marking a lead
  "Lost") should confirm before committing, following §10's dialog pattern — not every drag needs a
  confirmation, only consequential ones.
- **Entity-scoped data**: a board's query must be entity-keyed exactly as the dashboard's is
  (§18) — never show cards from another entity, and never let a drag silently reassign a card to
  the wrong entity context.

## 8. Search, filter, sort, pagination (planned — no implementation exists yet)

- Search/filter controls: `Input` for the search field (with a `Search` Lucide icon prefix),
  `DropdownMenu`-based filter chips/selects — reuse the existing primitives rather than adding a
  new combobox dependency without approval (§20).
- Sorting: expose on table column headers (§6) with `aria-sort`, never a separate hidden "sort by"
  control unless a module genuinely has no table.
- Pagination: prefer cursor/offset controls styled as `Button variant="ghost"` with `aria-label`s
  ("Previous page"/"Next page") and a live region announcing the current page/range, consistent
  with §17.

## 9. Detail drawer (planned — no implementation exists yet)

- Build on Radix `Dialog` in a side-sheet orientation (the existing `Dialog` wrapper's
  Radix foundation already gives focus trap, Escape-to-close and `aria-describedby` for free —
  extend it with a `side` prop rather than writing a second dialog primitive from scratch).
- Must restore focus to the control that opened it, the same way the logout confirmation dialog's
  `restoreFocusRef` prop already does — this is a known Radix gap, not optional polish.

## 10. Status indicators, dialogs, notifications, empty/loading/error states

- Always use `StatusBadge` (`status-badge.tsx`) for a record's status; it already carries the
  correct semantic colour pairing per status. Don't re-derive colour-by-status logic in a new
  component — import the existing status→tone mapping pattern established in
  `lead-status-tone.ts` and extend it for a new status domain rather than duplicating its shape.
- KPI deltas follow the `DeltaIndicator` pattern from `dashboard-page.tsx`: the arrow direction is
  always the delta's raw numeric sign; colour is chosen from a separate
  `favorableDirection: "increase" | "decrease"` prop. Never infer colour from the sign alone — that
  was FE-DS.3 round 1's bug (a real increase in lost deals rendered as false good news).
- Every confirmation dialog needs a `title`, a `description` (rendered through Radix's
  `Dialog.Description`, wired to `aria-describedby` automatically — never omit it for a
  destructive action), and an explicit Cancel + destructive-styled confirm button pair, matching
  the logout dialog in `shell.tsx` exactly. A destructive confirmation never auto-submits on Enter;
  the confirm button must be clicked or reached via Tab + Enter.
- Toast notifications go through the existing `notify()` helper (`lib/notify.ts`), which wraps
  **Sonner** — don't call `sonner`'s `toast` directly from a page component, and don't introduce a
  second toast library.
- Empty states: use `EmptyState` with one of the existing illustrations (§12) rather than a bare
  "No data" string.
- Loading states: a `Skeleton`-based placeholder shaped like the real content (see the dashboard's
  `aria-label="Loading dashboard"` skeleton grid), not a bare spinner, and always with an
  `aria-label` or `aria-busy` so screen readers get a status.
- Error states: a visible message plus `role="alert"` (or `role="status"` for non-urgent info),
  matching the entity selector's inline error pattern — never swallow an error silently.

## 11. Icons

- **Lucide React only** — the sole icon library (FE-DS.2A vector-first standard); no second icon
  package may be added without owner approval.
- Sizes: 16px (`h-4 w-4`) for inline/compact controls (nav items, buttons, badges); 20px
  (`h-5 w-5`) for standalone toolbar/header icons; 24px (`h-6 w-6`) for larger standalone
  placements (empty states, illustration accents).
- **Stroke width — reconciled against actual shipped code**: every icon in a real, shipped
  application surface (the sidebar, header, dashboard, forms) uses Lucide's own **default stroke
  width of 2** — none of them passes a `strokeWidth` override. A `strokeWidth={1.75}` convention
  does exist in the codebase, but only inside the dev-only design-vision prototypes
  (`components/prototypes/*.tsx`, `dev-design-system-page.tsx`) — exploratory work that was never
  carried into any shipped component and is excluded from the production bundle. **The standard
  for new, shipped work is therefore the default stroke width (2), left unset** — do not add
  `strokeWidth={1.75}` to a new shipped component on the assumption that it was the approved
  value; it was an unshipped exploration, not the adopted standard. Do not mix stroke widths
  within one shipped view.
- A purely decorative icon (one that duplicates adjacent visible text) gets `aria-hidden="true"`;
  an icon that is itself the only label for a control gets the control's own `aria-label` instead
  (never both, never neither). **This includes an icon nested inside an icon-only button**: the
  icon itself is `aria-hidden="true"` and the surrounding `<button>` carries the `aria-label` — the
  two are not in conflict, since the icon is decorative *relative to the button*, which is what
  actually needs (and has) the accessible name. This is the existing shipped pattern (see
  `shell.tsx`'s sidebar-collapse/theme-toggle/user-menu buttons), not a new rule.

## 12. Illustrations and motion

- Locally hosted SVG illustrations only, under `components/illustrations/` — no external
  illustration service or CDN. Existing, in the established hierarchy — the extruder is the
  flagship, approved login hero; the others support secondary surfaces: `testron-extruder.tsx`
  (login hero, animated — preserve exactly as approved, including its pause/resume control),
  `engineering-illustration.tsx` and `empty-state-illustration.tsx` (secondary/empty-state
  illustrations), `animated-checkmark.tsx` (a small success-confirmation accent, not a hero
  illustration). A new module's illustration need is a secondary one by default — it does not
  introduce a second "hero" alongside the extruder without a specific owner decision.
- Any illustration with its own JS-driven animation (not a pure CSS transition/keyframe) must call
  `usePrefersReducedMotion()` (`hooks/use-reduced-motion.ts`) directly, the way the extruder and
  the dashboard's chart entrance both do.
- **Motion is CSS-first**: duration tokens `--motion-duration-press` (120ms) through
  `--motion-duration-drawer` (320ms), and easing tokens `--motion-ease-out`,
  `--motion-ease-decelerate`, `--motion-ease-overshoot` — pick the token matching the
  interaction's weight, never a bespoke duration. JavaScript-driven animation is the documented
  exception for the two cases above (Recharts has no CSS equivalent for its own entrance
  animation), not the default approach for a new component.
- **Reduced motion**: a single global rule in `index.css`
  (`@media (prefers-reduced-motion: reduce)`) forces every CSS animation/transition's duration to
  near-zero — this covers Radix's own open/close transitions (dialog, dropdown, sidebar) and the
  illustration `@keyframes` automatically; a new component using CSS transitions needs no extra
  reduced-motion handling. A component using a JS-driven animation is the one case that **does**
  need its own `usePrefersReducedMotion()` check.

## 13. Light/dark theme

- Every semantic colour token must have both a `:root` (light) and `.dark` value — see §4. Never
  ship a component that only looks correct in one theme.
- Theme is a user toggle (`context/theme-context.tsx`), not driven by `prefers-color-scheme` — it
  is stored in `localStorage` under the key **`testron.theme`** (`THEME_STORAGE_KEY` in
  `theme-context.tsx` — note this differs in naming convention from the sidebar's own storage key,
  `testron-one:sidebar-collapsed` in `shell.tsx`; both are existing, shipped keys and neither is
  being renamed by this document). Don't add an OS-preference auto-switch without an explicit
  decision, since the current product deliberately keeps it a manual toggle with its own accessible
  control (`aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}` in
  `shell.tsx`).

## 14. Accessibility acceptance criteria (for any new module)

A new page/component is not done until all of the following hold — the same bar FE-DS.4 verified
against the existing shell/dashboard:

- Every interactive element has an accessible name (visible text, or an explicit `aria-label`).
- Every form input has a linked `<label>` (`htmlFor`/`id`), not a placeholder standing in for one.
- Heading levels form a logical hierarchy within the page (no skipped levels).
- Every interactive element is reachable and operable by keyboard alone, in a sensible tab order.
- Any drag-based interaction (§7) has a non-drag keyboard alternative — never the only way to
  perform an action.
- **Colour contrast**: normal text at least **4.5:1** against its background; large text (≥18pt
  regular or ≥14pt bold) at least **3:1**; essential non-text elements (icon-only control
  boundaries, focus indicators, chart-slice borders used to distinguish data) at least **3:1**
  where the distinction is load-bearing for understanding the content. These are target ratios to
  design and review against — see the explicit non-claim below for what has and hasn't been
  independently measured.
- `:focus-visible` is never suppressed — the global outline rule in `index.css` already applies
  everywhere; don't override it with `outline: none` anywhere.
- A dialog traps and restores focus (Radix gives trapping; restoration needs the
  `restoreFocusRef` pattern — see §10).
- A chart or other purely visual data representation has a textual equivalent (see `chart.tsx`'s
  per-cell `aria-label`, `role="img"`), not color/shape alone.
- An error is announced (`role="alert"`), not only shown visually.
- A loading/busy state is exposed to assistive tech (`aria-busy` or an `aria-label`'d skeleton),
  not a silent visual-only spinner.
- `prefers-reduced-motion` is respected (§12).
- No new dependency may be added to satisfy an accessibility requirement (e.g. an automated-audit
  package) without owner approval first — see §20 and `CLAUDE.md`.

**This list is a baseline target, not a conformance claim.** FE-DS.4's verification checked these
criteria through the existing toolchain (the browser's own accessibility tree and source reading),
not an automated WCAG scanner and not independent colour-contrast measurement — **full WCAG
conformance is not claimed**. See `SESSION_HANDOVER.md`'s FE-DS.4 section for the precise scope of
what was and wasn't checked.

## 15. Business data presentation

A module presenting business/financial data (leads, quotations, reports) must follow these rules
consistently, rather than each module inventing its own formatting:

- **Currency denomination**: always show the currency alongside a monetary figure (a code or
  symbol, never a bare number) — `Quotation.currency` is free text today with no entity-level
  default guarantee (`quotationDefaults.ts`), so a figure without its currency is ambiguous.
- **Multi-currency aggregation safeguard**: never sum or average monetary figures across records
  without first confirming they share one currency. Where that cannot be confirmed, withhold the
  aggregate rather than showing an unverified or approximate total — this is the exact rule the
  dashboard's pipeline-value card already follows (both "Open pipeline value" and "Weighted
  forecast" show "Unavailable" rather than a number, per FE-DS.3's closure). **P0-R05 is retained**
  for the future currency-aware reporting sprint that will actually solve this; this document does
  not resolve it.
- **Technical symbols and units**: use the unit the backend actually records (kg, mm, kW, etc.)
  verbatim — never silently convert a unit for display.
- **Date and time-zone presentation**: render dates/times in the viewer's local time zone by
  default (matching the existing `followUpBucket()`/`classifyFollowUp()` pattern, which already
  uses `Intl.DateTimeFormat` for local-date comparison), and be explicit about the zone wherever a
  date is business-critical (a follow-up due date, a quotation's validity date).
- **Zero versus unavailable**: a real zero and "no data"/"not applicable" must never share one
  display value — follow the existing `winRatePercent: number | null` pattern (`null` when nothing
  closed this month, never silently `0`) for any new metric with the same ambiguity.
- **Record identifiers**: show a stable, human-meaningful identifier (not only an internal numeric
  ID) wherever a user needs to reference a record outside the app (a quotation number, a lead
  reference).
- **Audit history**: where a module exposes a record's change history, attribute each change to
  its actual actor and timestamp (matching the dashboard's recent-activity pattern, which already
  shows creator + readable timestamp) — never an unattributed "updated" line.
- **Permission-aware presentation**: a field a user isn't authorized to see is omitted entirely,
  not shown blurred/masked/placeholder — matching the existing module/permission gating pattern
  (§18).

## 16. Route-level performance requirements

- A route's own JS chunk is lazy-loaded via **`React.lazy()` + a shared `<Suspense>` boundary**,
  each route additionally wrapped in a `RouteErrorBoundary` (`app/router.tsx`'s own
  `renderRoute()`-style wrapper, pairing `RouteErrorBoundary` with `Suspense` and a per-route
  `RouteFallback` loading label) — this is the actual architecture in place today; a lazy route
  never ships without both its own error boundary and its own loading fallback. Never add a page
  to the eagerly-bundled entry chunk.
- The **login path's gzip JS total must stay at or under ~200KB** (entry chunk + login's own
  chunks) and must never pull in a chart library or any other page's module graph — verify with a
  network trace against the production build (`npm run build` + `npm run preview`), not the dev
  server, since dev serves unbundled ES modules.
- A route that needs a heavy third-party dependency (a chart library, a rich-text editor, etc.)
  must keep it inside that route's own lazy chunk, never the shared/entry chunk — this is exactly
  how `recharts` is scoped to `dashboard-page.tsx`'s chunk today.
- Development-only code (a fixture-preview entry, a design-system demo route) must be verifiably
  absent from the production bundle — confirmed by grepping `dist/assets/*.js` and `dist/index.html`
  for its identifying strings after every build that could affect bundling, not assumed.
- Production builds do not ship source maps publicly (existing policy, unchanged) — maps exist
  locally for debugging only and are never part of what gets deployed.

## 17. Pagination and live-region feedback

Covered under §8 (controls) and §14 (accessibility) — a paginated or incrementally-loaded list must
announce its current state (page number, result count, or "no more results") through a live region,
not a purely visual indicator.

## 18. Entity and permission-aware presentation

**Query-key entity scoping is necessary but is not, by itself, a complete security boundary.** A
future module must treat all of the following as required, not optional, alongside the existing
query-key pattern:

- **Entity-scoped query keys**: any data-fetching hook must key its cache by the active entity
  (`["resource-name", activeEntityId]`, matching `["dashboard", activeEntityId]`), so switching to
  an entity with **no existing cache entry** is a guaranteed cache miss — never a different
  entity's data rendered under the new key. **This is not an unconditional cache-miss guarantee**:
  TanStack Query's own default cache lifetime (`gcTime`) means that switching back to an entity
  visited earlier in the same session, within that lifetime, can serve its previously-cached
  response immediately (correctly scoped to that entity, but potentially stale) while a background
  refetch runs — the dashboard's own query sets no explicit `staleTime`/`gcTime` override today, so
  this is the actual, current behaviour, not a hypothetical edge case. What query-key scoping
  reliably prevents is a *client-rendering* artifact of showing a **different** entity's data under
  the active entity's name; it does not guarantee freshness on return to a previously visited one,
  and it does not by itself enforce who is allowed to see what — see the next point.
- **Backend authorization is the actual boundary**: every request must be authorized server-side
  for the entity it targets, independent of whatever the client believes the active entity is — a
  client-side query key can never substitute for a server-side check.
- **Query cancellation and invalidation on switch**: an in-flight request for the previous entity
  must be cancelled or its response ignored/invalidated on arrival if a switch has since occurred
  — an in-flight response landing after a switch must never be allowed to render as if it were the
  new entity's data.
- **No previous-entity placeholder data**: don't use TanStack Query's `placeholderData`/`keepPreviousData` options across an entity-key change in a way that would show the old entity's figures while the new entity's request is in flight — prefer the existing pattern (skeleton while loading, §10) for an entity switch specifically.
- **Safe mutation behaviour during a switch**: a mutation in flight when the user switches entities
  must not be allowed to silently apply to the newly active entity instead of the one it was
  started against — confirm the target entity server-side, or block the switch until the mutation
  settles.
- **Failed switches never substitute**: a failed entity switch must leave the current selection
  exactly as it was and show an inline error — never silently fall back to another entity (see
  `entity-selector.tsx`'s own doc comment and implementation).
- **P0-R01 preserved, not resolved**: the documented shared-session, cross-tab `activeEntityId`
  behaviour (`P0_RISK_REGISTER.md`) is a *session-sharing* risk, distinct from the client-cache
  staleness question above — nothing in this document, and nothing FE-DS.3/FE-DS.4 verified,
  resolves or claims to resolve it. No backend change is authorized by this document.
- Navigation items and page content must respect the existing permission/module-gating pattern
  (`nav-config.ts` / `APP_MODULES`) — a module not yet implemented is a "Coming Soon" destination
  that never implies record-level drill-down it doesn't actually have.

## 19. Component reuse requirements

- Before adding a new UI primitive, check `components/ui/` first — a near-identical component
  already existing almost always means extending it (a new variant, a new prop) rather than
  writing a parallel one. §1's "implemented" list is the first place to check.
- A new business module must reuse `StatusBadge`, `DeltaIndicator`'s pattern (not its exact
  component, which is dashboard-specific, but its arrow/colour separation rule), `EmptyState`,
  `Skeleton`, and the semantic colour/typography tokens — not introduce parallel one-off styling.

## 20. Testing and independent review requirements

- Every new interactive component needs its own `*.test.tsx` (React Testing Library + Vitest),
  following the existing pattern: render through the project's test-provider wrapper, assert on
  accessible roles/text (`getByRole`, `findByText`), not implementation details or snapshots.
- A genuine integration gap (not just a missing unit test) gets a focused test in the relevant
  page's own test file, the way the entity-switch stale-data test was added to
  `dashboard-page.test.tsx` rather than as a new, separate test file.
- No new runtime dependency (a component library, an icon set, an animation library, a table/grid
  library such as TanStack Table, a drag-and-drop package for Kanban) may be added without the
  project owner's explicit approval first — this includes Motion for React, which was evaluated
  and explicitly not installed (see `SESSION_HANDOVER.md`).
- Each module sprint goes through the same independent-review process this design system itself
  went through (FE-DS.2A through FE-DS.4): a completion report, actual regression figures, and a
  stop for review before the next sprint begins — not a self-declared "done."

---

Distinguishing implemented vs. planned vs. deferred, one more time for clarity:

- **Implemented and verified**: §1 (existing components), §3–§5, §10–§13, §16, the testing
  baseline in §20 — code that exists today and has been independently reviewed.
- **Planned conventions for components that do not exist yet**: §6 (Tables), §7 (Kanban), §8
  (search/filter/pagination), §9 (detail drawer) — written now so a future module doesn't invent
  its own pattern, but **not to be built during this sprint**.
- **Deferred functionality, unaffected by this document**: multi-currency reporting (§15, P0-R05),
  per-slice chart keyboard navigation, the shared-session cross-tab entity risk (§18, P0-R01),
  mobile/tablet responsive acceptance (FE-0.4), and role-specific authorization testing (FE-0.3C).
