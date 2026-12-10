# FE-0.3A Manual Browser Acceptance Checklist

## Final owner acceptance (2026-12-10)

**All 8 sections accepted — 179/179 manual requirements passed, as reported by the project
owner:**

| Section | Requirements passed |
|---|---:|
| 1. Login and session restoration | 11/11 |
| 2. Forgot-password workflow | 11/11 |
| 3. Password-change workflow | 15/15 |
| 4. Application shell and UI/UX | 21/21 |
| 5. Entity selector and switching | 22/22 |
| 6. Logout and protected routes | 33/33 |
| 7. Dashboard and data accuracy | 33/33 |
| 8. My Profile and account management | 33/33 |
| **Total** | **179/179** |

Corrections 01–06 below are all accepted. These are the owner's own reported manual results,
distinct from this session's automated test/build/regression results recorded in
`SESSION_HANDOVER.md`. The owner restored their profile information after manual testing and
separately visually verified the final My Profile page. **FE-0.3A closure means accepted for
continued local development, not production deployment readiness.**

## Corrections record

- **Correction 01 (2026-12-10):** no voluntary Change Password entry point existed. Fixed —
  added to the user menu, reusing the existing `PATCH /api/auth/profile` endpoint (no backend
  change). **Accepted by the project owner.**
- **Correction 02 (2026-12-10):** (1) Testron logo too small; (2) no My Profile option; (3)
  user profile button not clearly visible. Fixed — logo enlarged on the expanded sidebar and
  the login/forgot-password/change-password pages; the profile trigger rebuilt as a bordered
  pill with an avatar, name, role and chevron that is always rendered; a new My Profile page
  added. **Accepted by the project owner for manual retesting.**
- **Correction 03 (2026-12-10):** logo sizing reduced further — expanded sidebar logo from
  ~190px to ~142.5px (25% reduction), auth-page logo from 64px to 48px. Collapsed sidebar
  icon size and existing responsive CSS left unchanged. Detailed tablet/mobile responsive
  testing is **deferred to FE-0.4**; desktop/laptop acceptance requirements remain in force.
  **Accepted — 19 of 21 revised Section 4 checks confirmed; branding and navigation final
  acceptance pending.**
- **Correction 04 (2026-12-10):** (1) logo still too small; (2) authorized-but-unimplemented
  nav items (Leads, Reminders, Quotations, Reports, Masters, Users) were rendered as
  non-navigable disabled entries for every user, conflating "not yet built" with "not
  authorized." Fixed — sidebar logo increased from ~142.5px to 171px (20% increase),
  auth-page logo from 48px to ~58px; an authorized module now links to its Coming Soon page
  (shows its planned sprint) instead of being locked, while a module the user is not granted
  stays hidden from the sidebar and is also redirected away from its URL directly (new
  `ModuleRoute` guard). **Accepted — branding and navigation passed.**
- **Correction 05 (2026-12-10):** collapsed sidebar re-expanded on page refresh. Root cause:
  `collapsed` was plain in-memory `useState(false)`, never persisted. Fixed — persisted to
  `localStorage` under `testron-one:sidebar-collapsed`, read synchronously on mount (no
  flicker), defaults to expanded, degrades gracefully if storage is unavailable or the stored
  value is invalid. **Accepted.**
- **Correction 06 (2026-12-10):** logout confirmation dialog appeared top-left instead of
  centred, the profile dropdown stayed open behind it, and the dark-mode overlay looked like a
  flat grey wash. Root causes: Tailwind's Preflight resets every element's margin to 0, which
  breaks the native `<dialog>` centering trick (`margin: auto`); the overlay used the
  theme-invertible `neutral-950` token, which flips to near-white in dark mode; and
  `DropdownMenuItem` never closed its own menu on selection. Fixed in the shared `Dialog` and
  `DropdownMenu` components (so every current and future confirmation dialog benefits), plus
  added keyboard-focus restoration to the profile menu trigger on cancel and a background
  scroll lock while a dialog is open. **Accepted.**

Prepared 2026-12-10. **Not yet performed.** For the project owner to work through in a
browser against the editable frontend (port 5174), compared side by side with the recovered
frontend (port 5173) where noted. Nothing in this document should be read as a claim that
manual acceptance has happened — every item stays unchecked until the project owner confirms
it. Uses **synthetic local data only** (`apps/api/prisma/dev.local.sqlite`), never production.

## Before you start

1. Start the backend and editable frontend:
   ```powershell
   npm run dev:web
   ```
2. Open **http://127.0.0.1:5174** in a browser. **Use a separate browser profile** (or a
   private window) from any tab already signed in at **http://127.0.0.1:5173** — the session
   cookie is shared by host, not isolated by port (confirmed in
   [FRONTEND_PARALLEL_DEV.md](../02-architecture/FRONTEND_PARALLEL_DEV.md)); signing in on one
   port signs the other in too.
3. Use the existing synthetic administrator account (see
   [SESSION_HANDOVER.md](SESSION_HANDOVER.md) — the password is intentionally not recorded in
   this repository; the project owner holds it).

## Known limitations to expect (not FE-0.3A defects)

- Only **Dashboard** is a working page. Every other sidebar item (Leads, Reminders,
  Quotations, Reports, Masters, Users) is shown disabled with a "Soon" badge — this is
  intentional, not a bug.
- Pipeline-value figures on the dashboard are shown **without a currency symbol** — the
  backend does not tie a single currency to an entity or to that aggregate (each quotation
  carries its own currency), so attaching one would be an unverified assumption.
- No synthetic Sales-role user exists yet — role-specific acceptance (what a `sales` user
  sees vs. `admin`/`super_admin`) cannot be exercised as a real browser session until that
  account is created, scheduled before FE-0.3C.
- Outbound email remains disabled in local development — the forgot-password flow can be
  checked for the request reaching the backend, not for an email actually arriving.

## Checklist

### 1. Login
- [ ] Load `/` while signed out — redirected to `/login`.
- [ ] Submit the form empty — "Email is required" / "Password is required" shown, no request sent.
- [ ] Enter an invalid email format — validation error shown before submission.
- [ ] Toggle "Show password" — password becomes visible, toggles back to hidden.
- [ ] Submit a wrong password — the backend's generic "Invalid email or password" is shown
      (no hint about which field was wrong).
- [ ] Submit the correct email/password — signed in, redirected to the dashboard.
- [ ] Reload the page while signed in — session restores from the existing cookie, no
      re-login required.

### 2. Forgot password
- [ ] Open "Forgot your password?" from the login page.
- [ ] Submit a valid email — the generic "If that email is registered…" message is shown.
- [ ] Confirm no password or token is ever visible in the browser's storage (DevTools →
      Application → Local/Session Storage should show nothing sensitive).

### 3. Forced password change
- [ ] If an account has `mustChangePassword` set, confirm it is redirected to
      `/change-password` on login and cannot reach any other page until it completes the form.
      (Skip if no such account exists in this database.)

### 4. Application shell
- [ ] Collapse and expand the sidebar — icons-only vs. icon+label, state is visually clear.
- [ ] Collapse the sidebar, refresh the page — it stays collapsed. Expand it, refresh — it
      stays expanded. Confirm the preference also survives navigating to another page,
      switching entities, toggling light/dark, and closing/reopening the browser.
- [ ] Confirm the logo appears clearly sized (~171px wide, increased from ~142.5px in
      Correction 04) in the expanded sidebar, and as a small icon when collapsed — not
      stretched or distorted either way.
- [ ] Confirm the breadcrumb shows "Testron ONE / Dashboard".
- [ ] For a module you are authorized for but that is not yet built (e.g. Leads), confirm the
      sidebar item is clickable, shows a "Soon" badge, and navigates to a Coming Soon page with
      the correct module name, heading, breadcrumb, and (where documented) its planned sprint.
- [ ] For a module you are **not** authorized for, confirm it does not appear in the sidebar at
      all, and typing its URL directly redirects you back to the dashboard rather than showing
      the page.
- [ ] Toggle the theme button — light/dark switches, text stays readable in both, logo and
      profile button stay visible in both.
- [ ] Confirm the profile button (avatar circle with initials + your name + your role +
      chevron) is clearly visible in the top-right header at all times — expanded sidebar,
      collapsed sidebar, with or without an active entity.
- [ ] Desktop/laptop widths only: the profile button (avatar, name, role, chevron) stays
      visible and the dropdown opens fully on-screen, not clipped by the header. (Detailed
      tablet/mobile responsive testing is deferred to FE-0.4 — Correction 03.)
- [ ] Open the profile dropdown and confirm it lists, in order: My Profile, Change password,
      Log out.
- [ ] Tab through the profile button and its dropdown items with the keyboard only — focus is
      visible at each step, Escape closes the menu.

### 5. Entity selector
- [ ] Confirm the entity selector is visible even immediately after login.
- [ ] With multiple entities granted, open the selector and switch to the other entity —
      dashboard data updates to reflect the new entity.
- [ ] Confirm switching entities does not briefly show the previous entity's data under the
      new entity's label.
- [ ] If an account has only one entity grant, confirm the selector shows that name without
      an interactive dropdown.
- [ ] If an account has no entity access, confirm the selector shows "No entity access
      configured" rather than disappearing.

### 6. Logout
- [ ] Open the user menu, choose "Log out" — a confirmation dialog appears, centred in the
      viewport (not top-left), with the profile dropdown closed behind it.
- [ ] Confirm positioning stays centred with both the sidebar expanded and collapsed, and on a
      narrower window.
- [ ] Toggle dark mode with the dialog open — the background overlay dims the page without
      looking like a flat grey wash; the dialog panel itself stays legible in both themes.
- [ ] Cancel the dialog (button, or Escape) — nothing happens, still signed in, and keyboard
      focus returns to the profile menu button.
- [ ] Confirm logout — signed out, redirected to `/login`.

### 7. Dashboard
- [ ] Confirm the open-leads count, overdue/due-today follow-up counts, and win-rate figure
      match what you'd expect for the active entity's actual data.
- [ ] Confirm "Leads by status" lists match the entity's actual lead statuses.
- [ ] Confirm "Follow-ups due" and "Recent activity" show real records, not placeholder text.
- [ ] Switch to an entity with no leads (if one exists) — confirm an empty state is shown,
      not a blank screen or fabricated sample numbers.

### 8. My Profile (new in Correction 02)
- [ ] Open "My Profile" from the profile dropdown — a protected page loads (direct
      navigation while signed out redirects to `/login`, same as any other protected route).
- [ ] Confirm your name, designation and email are shown under Personal information, and
      email is shown as read-only (cannot be typed into).
- [ ] Confirm Account information shows your real role, "Active" status, your actual assigned
      entities, and your actual module permissions (or "All modules (Super Admin)" for a
      super_admin) — nothing fabricated or placeholder.
- [ ] Edit your name or designation and save — confirm the success message appears and the
      new value is reflected in the profile button immediately.
- [ ] Confirm there is no way to edit role, account status, entity assignments or module
      permissions from this page.
- [ ] Click "Change password" from Account security — it opens the same voluntary
      Change Password page confirmed in Section 3.

## After the checklist

Report back which items passed, which failed, and anything unexpected. **Do not consider
FE-0.3A's manual acceptance step complete until this feedback is given and reviewed.**
