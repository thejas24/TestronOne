import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { ProtectedRoute } from "./protected-route";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderProtected(initialEntries: string[]) {
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/login" element={<div>login-page</div>} />
      <Route path="/change-password" element={<div>change-password-page</div>} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <div>protected-content</div>
          </ProtectedRoute>
        }
      />
    </Routes>,
    { initialEntries },
  );
  return render(tree);
}

describe("ProtectedRoute", () => {
  it("redirects to /login when there is no session", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" })));
    renderProtected(["/"]);
    await waitFor(() => expect(screen.getByText("login-page")).toBeInTheDocument());
  });

  it("renders the protected content once a session restores from the existing cookie", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(200, { user: sessionUserFixture() })));
    renderProtected(["/"]);
    await waitFor(() => expect(screen.getByText("protected-content")).toBeInTheDocument());
  });

  it("redirects to /change-password when the session requires a fresh password", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(200, { user: sessionUserFixture({ mustChangePassword: true }) })),
    );
    renderProtected(["/"]);
    await waitFor(() => expect(screen.getByText("change-password-page")).toBeInTheDocument());
  });
});
