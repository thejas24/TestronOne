import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { DevVisualHarnessPage } from "./dev-visual-harness-page";

// FE-DS.2C round-7 review: the harness must never let a real network request through, no matter
// what a tester clicks — not merely rely on the tester avoiding the Save button. These tests
// verify the structural block itself, not the UI convention.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderHarness(initialPath = "/dev/visual-harness") {
  const router = createMemoryRouter(
    [{ path: "/dev/visual-harness/*", element: <DevVisualHarnessPage /> }, { path: "/profile", element: <div>real-profile-page</div> }],
    { initialEntries: [initialPath] },
  );
  return render(<RouterProvider router={router} />);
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

  it("restores the real fetch on unmount", async () => {
    const realFetchSpy = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", realFetchSpy);

    const { unmount } = renderHarness("/dev/visual-harness/profile");
    await screen.findByDisplayValue("Admin");
    expect(window.fetch).not.toBe(realFetchSpy);

    unmount();
    expect(window.fetch).toBe(realFetchSpy);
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
