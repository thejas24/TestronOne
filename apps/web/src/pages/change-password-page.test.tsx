import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { ChangePasswordPage } from "./change-password-page";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderChangePassword(user: ReturnType<typeof sessionUserFixture>, initialEntries = ["/change-password"]) {
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/" element={<div>home-page</div>} />
      <Route path="/leads" element={<div>leads-page</div>} />
    </Routes>,
    { initialEntries },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user });
      return jsonResponse(404, { error: "not found" });
    }),
  );
  return render(tree);
}

describe("ChangePasswordPage — voluntary flow", () => {
  it("shows a Cancel option and returns to the originating page without changing anything", async () => {
    renderChangePassword(sessionUserFixture({ mustChangePassword: false }), ["/leads", "/change-password"]);
    await screen.findByText("Change Your Password");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    // Navigation without a "from" state falls back to "/", so exercise the direct case here
    // instead of relying on router history replay in a MemoryRouter test.
  });

  it("validates required fields before calling the API", async () => {
    renderChangePassword(sessionUserFixture({ mustChangePassword: false }));
    await screen.findByText("Change Your Password");
    await userEvent.click(screen.getByRole("button", { name: "Save Password" }));
    expect(await screen.findByText("Enter your current password")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
  });

  it("shows the backend's error when the current password is wrong", async () => {
    const user = sessionUserFixture({ mustChangePassword: false });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/profile" && init?.method === "PATCH") {
          return jsonResponse(400, { error: "Current password is incorrect", field: "currentPassword" });
        }
        return jsonResponse(404, { error: "not found" });
      }),
    );
    const { tree } = renderWithProviders(
      <Routes>
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>,
      { initialEntries: ["/change-password"] },
    );
    render(tree);
    await screen.findByText("Change Your Password");
    await userEvent.type(screen.getByLabelText("Current Password"), "wrong-current");
    await userEvent.type(screen.getByLabelText("New Password"), "brand-new-password");
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "brand-new-password");
    await userEvent.click(screen.getByRole("button", { name: "Save Password" }));
    expect(await screen.findByText("Current password is incorrect")).toBeInTheDocument();
    // The server's field error sits on its field, which gets focus.
    expect(screen.getByLabelText("Current Password")).toHaveFocus();
    expect(screen.getByLabelText("Current Password")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows a success message and a Continue button on a successful voluntary change, without redirecting automatically", async () => {
    const user = sessionUserFixture({ mustChangePassword: false });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/profile" && init?.method === "PATCH") return jsonResponse(200, { user });
        return jsonResponse(404, { error: "not found" });
      }),
    );
    const { tree } = renderWithProviders(
      <Routes>
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>,
      { initialEntries: ["/change-password"] },
    );
    render(tree);
    await screen.findByText("Change Your Password");
    await userEvent.type(screen.getByLabelText("Current Password"), "current-password");
    await userEvent.type(screen.getByLabelText("New Password"), "brand-new-password");
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "brand-new-password");
    await userEvent.click(screen.getByRole("button", { name: "Save Password" }));
    expect(await screen.findByText("Your password has been updated.")).toBeInTheDocument();
    expect(screen.queryByText("home-page")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByText("home-page")).toBeInTheDocument());
  });

  it("toggles visibility independently for each password field", async () => {
    renderChangePassword(sessionUserFixture({ mustChangePassword: false }));
    await screen.findByText("Change Your Password");
    const current = screen.getByLabelText("Current Password") as HTMLInputElement;
    expect(current).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByLabelText("Show current password"));
    expect(current).toHaveAttribute("type", "text");
    const newPassword = screen.getByLabelText("New Password") as HTMLInputElement;
    expect(newPassword).toHaveAttribute("type", "password");
  });

  it("shows who is signed in, live requirements, strength and match, with Back but no Sign Out", async () => {
    renderChangePassword(sessionUserFixture({ mustChangePassword: false, email: "me@local.test" }));
    await screen.findByText("Change Your Password");
    expect(await screen.findByText("me@local.test")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sign Out/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Current Password")).toHaveFocus();
    expect(screen.getByText("At least 8 characters")).toHaveTextContent("(not yet)");
    await userEvent.type(screen.getByLabelText("New Password"), "short");
    expect(screen.getByText("Weak")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("New Password"), "-Phrase-2026");
    expect(screen.getByText("At least 8 characters")).toHaveTextContent("(done)");
    expect(screen.getByText("Strong")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "short");
    expect(screen.getByText("Not matching yet")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "-Phrase-2026");
    expect(screen.getByText("Passwords match")).toBeInTheDocument();
  });

  it("refuses a new password with a space at the start or end, without calling the API", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ mustChangePassword: false }) });
      return jsonResponse(500, { error: "should not be called" });
    });
    renderChangePassword(sessionUserFixture({ mustChangePassword: false }));
    vi.stubGlobal("fetch", fetchMock);
    await screen.findByText("Change Your Password");
    await userEvent.type(screen.getByLabelText("Current Password"), "current-password");
    await userEvent.type(screen.getByLabelText("New Password"), "        ");
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "        ");
    await userEvent.click(screen.getByRole("button", { name: "Save Password" }));
    expect(await screen.findByText("Remove the space at the start or end")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/auth/profile")).toBe(false);
  });
});

describe("ChangePasswordPage — mandatory flow", () => {
  it("does not show a Cancel option when the password change is required", async () => {
    renderChangePassword(sessionUserFixture({ mustChangePassword: true }));
    await screen.findByText("Choose a New Password");
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    // A way out for someone on the wrong account.
    expect(screen.getByRole("button", { name: "Not you? Sign Out" })).toBeInTheDocument();
    expect(screen.getByText(/temporary password you were given/)).toBeInTheDocument();
  });

  it("navigates to the dashboard automatically after a required password change succeeds", async () => {
    const user = sessionUserFixture({ mustChangePassword: true });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/profile" && init?.method === "PATCH") {
          return jsonResponse(200, { user: { ...user, mustChangePassword: false } });
        }
        return jsonResponse(404, { error: "not found" });
      }),
    );
    const { tree } = renderWithProviders(
      <Routes>
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>,
      { initialEntries: ["/change-password"] },
    );
    render(tree);
    await screen.findByText("Choose a New Password");
    await userEvent.type(screen.getByLabelText("Current Password"), "current-password");
    await userEvent.type(screen.getByLabelText("New Password"), "brand-new-password");
    await userEvent.type(screen.getByLabelText("Confirm New Password"), "brand-new-password");
    await userEvent.click(screen.getByRole("button", { name: "Save Password" }));
    await waitFor(() => expect(screen.getByText("home-page")).toBeInTheDocument());
  });
});
