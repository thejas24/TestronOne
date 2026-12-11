import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { DevVisualHarnessPage, installHarnessIsolationForRoute } from "./dev-visual-harness-page";

// FE-DS.2C / FE-DS.3-preflight: the harness must never let a real network request through, no
// matter what a tester clicks, and must be safe under React's <StrictMode> (already wrapping the
// whole app in main.tsx). These tests verify the structural guarantees themselves, not a UI
// convention — mirroring how router.tsx actually wires the isolation (a route `loader`, not a
// render-time side effect), so a passing test here reflects the real app's behavior.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderHarness(initialPath = "/dev/visual-harness", { strict = false }: { strict?: boolean } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: "/dev/visual-harness/*",
        loader: () => {
          installHarnessIsolationForRoute();
          return null;
        },
        element: <DevVisualHarnessPage />,
      },
      { path: "/profile", element: <div>real-profile-page</div> },
    ],
    { initialEntries: [initialPath] },
  );
  const tree = <RouterProvider router={router} />;
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe("DevVisualHarnessPage isolation", () => {
  it("never calls the real fetch, even when the profile form is submitted", async () => {
    const realFetchSpy = vi.fn(async () => {
      throw new Error("the real network must never be reached by the fixture harness");
    });
    vi.stubGlobal("fetch", realFetchSpy);

    const user = userEvent.setup();
    renderHarness("/dev/visual-harness/profile");

    await screen.findByDisplayValue("Admin");
    await user.clear(screen.getByLabelText("Full name"));
    await user.type(screen.getByLabelText("Full name"), "Updated Name");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByText("Your profile has been updated.");
    expect(realFetchSpy).not.toHaveBeenCalled();
  });

  it("installs and settles correctly under <StrictMode> (loader-based install is not a render-time side effect, so it is immune to the double-mount/double-effect simulation StrictMode performs)", async () => {
    const realFetchSpy = vi.fn(async () => {
      throw new Error("the real network must never be reached by the fixture harness");
    });
    vi.stubGlobal("fetch", realFetchSpy);
    const originalGetItem = Storage.prototype.getItem;

    renderHarness("/dev/visual-harness/profile", { strict: true });

    await screen.findByDisplayValue("Admin");
    // Mounting itself (including StrictMode's simulated extra mount/unmount/remount pass) must
    // never reach the real network, and must leave exactly one active override installed, not a
    // doubled-up or unbalanced one.
    expect(realFetchSpy).not.toHaveBeenCalled();
    expect(Storage.prototype.getItem).not.toBe(originalGetItem);
  });

  it("restores the exact original fetch/Storage.prototype references on unmount, and survives a remount", async () => {
    const realFetchSpy = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", realFetchSpy);
    const originalGetItem = Storage.prototype.getItem;
    const originalSetItem = Storage.prototype.setItem;

    const { unmount } = renderHarness("/dev/visual-harness/profile");
    await screen.findByDisplayValue("Admin");
    expect(window.fetch).not.toBe(realFetchSpy);
    expect(Storage.prototype.getItem).not.toBe(originalGetItem);

    unmount();
    expect(window.fetch).toBe(realFetchSpy);
    expect(Storage.prototype.getItem).toBe(originalGetItem);
    expect(Storage.prototype.setItem).toBe(originalSetItem);

    // Remount: isolation re-installs cleanly a second time (idempotent install, clean restore).
    const second = renderHarness("/dev/visual-harness/profile");
    await screen.findByDisplayValue("Admin");
    expect(Storage.prototype.getItem).not.toBe(originalGetItem);
    second.unmount();
    expect(Storage.prototype.getItem).toBe(originalGetItem);
  });

  it("never touches sessionStorage, even for the isolated keys, preserving receiver semantics", async () => {
    window.sessionStorage.setItem("testron.theme", "untouched-session-value");
    const { unmount } = renderHarness();
    await screen.findByText("FIXTURE-BASED VISUAL EVIDENCE — not a real session.");

    const toggle = await screen.findByRole("button", { name: /switch to (dark|light) theme/i });
    await userEvent.setup().click(toggle);

    // sessionStorage must be completely unaffected by an override that only ever intercepts
    // calls received by `window.localStorage` specifically.
    expect(window.sessionStorage.getItem("testron.theme")).toBe("untouched-session-value");
    unmount();
    window.sessionStorage.removeItem("testron.theme");
  });

  it("isolates the real theme/sidebar localStorage keys while mounted", async () => {
    window.localStorage.setItem("testron.theme", "light");
    const { unmount } = renderHarness();
    await screen.findByText("FIXTURE-BASED VISUAL EVIDENCE — not a real session.");

    const toggle = await screen.findByRole("button", { name: /switch to (dark|light) theme/i });
    await userEvent.setup().click(toggle);

    // Unmount first: while the harness is still mounted, `window.localStorage` itself is the
    // isolation wrapper, so querying it mid-test would only read the fixture's own in-memory
    // map back — the real check is that unmounting (which restores the genuine localStorage)
    // reveals the real key was never actually written to.
    unmount();
    expect(window.localStorage.getItem("testron.theme")).toBe("light");
    window.localStorage.removeItem("testron.theme");
  });

  it("blocks navigation that would leave the fixture workspace", async () => {
    renderHarness();
    await screen.findByText("FIXTURE-BASED VISUAL EVIDENCE — not a real session.");

    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: "Leads" }));

    // Still on the harness, never reached the outer router's real "/leads" (unregistered here —
    // it would otherwise throw a "No routes matched" error if navigation had actually occurred).
    expect(screen.getByText("FIXTURE-BASED VISUAL EVIDENCE — not a real session.")).toBeInTheDocument();
  });

  it("replaces the session when the fixture selector changes", async () => {
    renderHarness();
    await screen.findByText("FIXTURE-BASED VISUAL EVIDENCE — not a real session.");
    expect(screen.getByText("Super Admin")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Fixture user:"), "Restricted (Dashboard only — single nav group)");

    expect(await screen.findByText("Sales")).toBeInTheDocument();
    expect(screen.queryByText("Super Admin")).not.toBeInTheDocument();
    expect(screen.queryByText("Sales & CRM")).not.toBeInTheDocument();
  });
});
