import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { LoginPage } from "./login-page";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderLogin() {
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<div>home-dashboard</div>} />
    </Routes>,
    { initialEntries: ["/login"] },
  );
  return render(tree);
}

describe("LoginPage", () => {
  // FE-DS.2C.1: the login form itself is unchanged (still wrapped by the new AuthLayout) — this
  // only confirms the approved branding panel (logo, heading, animated/static artwork) renders
  // alongside it, without affecting the form's own behavior (covered by every test below).
  it("renders the approved branding panel and a welcoming heading alongside the unchanged login form", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" })));
    renderLogin();
    expect(screen.getByText(/Engineering excellence\./)).toBeInTheDocument();
    expect(screen.getByText("Welcome")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign In" })).toBeInTheDocument();
  });

  it("shows validation errors for an empty submission without calling the API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" })));
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
  });

  it("toggles password visibility", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { error: "Unauthorized" })));
    renderLogin();
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(password).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByLabelText("Show password"));
    expect(password).toHaveAttribute("type", "text");
  });

  it("shows the backend's generic error message on a failed login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") return jsonResponse(401, { error: "Invalid email or password" });
        return jsonResponse(401, { error: "Unauthorized" });
      }),
    );
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "admin@local.test");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("redirects to the originating page after a successful login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/login" && init?.method === "POST") {
          return jsonResponse(200, { user: sessionUserFixture() });
        }
        return jsonResponse(401, { error: "Unauthorized" });
      }),
    );
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "admin@local.test");
    await userEvent.type(screen.getByLabelText("Password"), "correct-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));
    await waitFor(() => expect(screen.getByText("home-dashboard")).toBeInTheDocument());
  });
});
