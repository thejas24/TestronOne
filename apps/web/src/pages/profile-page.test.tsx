import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { ProfilePage } from "./profile-page";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderProfile(user: ReturnType<typeof sessionUserFixture>) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user });
      return jsonResponse(404, { error: "not found" });
    }),
  );
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/" element={<ProfilePage />} />
      <Route path="/change-password" element={<div>change-password-page</div>} />
    </Routes>,
  );
  return render(tree);
}

describe("ProfilePage", () => {
  it("renders personal and account information from the real session shape", async () => {
    renderProfile(
      sessionUserFixture({
        name: "Priya Sharma",
        email: "priya@local.test",
        jobTitle: "Operations Manager",
        role: "admin",
        modules: ["dashboard", "leads"],
      }),
    );
    await screen.findByDisplayValue("Priya Sharma");
    expect(screen.getByDisplayValue("Operations Manager")).toBeInTheDocument();
    expect(screen.getByDisplayValue("priya@local.test")).toBeInTheDocument();
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Leads")).toBeInTheDocument();
  });

  it("keeps role, account status, entities and module permissions read-only", async () => {
    renderProfile(sessionUserFixture());
    await screen.findByDisplayValue("Admin");
    expect(screen.getByLabelText("Full name")).not.toBeDisabled();
    expect(screen.getByLabelText("Designation")).not.toBeDisabled();
    expect(screen.getByLabelText("Email")).toBeDisabled();
    // Role, status, entities and module permissions have no associated form control at all.
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/status/i)).not.toBeInTheDocument();
  });

  it("renders correctly with no active entity, without fabricating an assignment", async () => {
    renderProfile(sessionUserFixture({ activeEntityId: undefined, entities: [] }));
    await screen.findByDisplayValue("Admin");
    expect(screen.getByText("None assigned")).toBeInTheDocument();
  });

  // FE-DS.2C round 7: Workspace Access must list each assigned entity individually (not a
  // comma-joined string), each with its own building icon.
  it("lists each assigned entity individually under Workspace access", async () => {
    renderProfile(sessionUserFixture());
    await screen.findByDisplayValue("Admin");
    const workspaceHeading = screen.getByText("Workspace access");
    const card = workspaceHeading.closest("div");
    expect(card).not.toBeNull();
    const entityItems = within(card as HTMLElement).getAllByRole("listitem");
    expect(entityItems).toHaveLength(2);
    expect(within(card as HTMLElement).getByText("Testron Engineering FZC LLC (UAE)")).toBeInTheDocument();
    expect(within(card as HTMLElement).getByText("Testron Engineering (India)")).toBeInTheDocument();
  });

  it("shows 'All modules (Super Admin)' rather than an empty list for a super_admin", async () => {
    renderProfile(sessionUserFixture({ role: "super_admin", modules: [] }));
    await screen.findByDisplayValue("Admin");
    expect(screen.getByText("All modules (Super Admin)")).toBeInTheDocument();
  });

  it("supports editing the name and designation via the existing profile API", async () => {
    const user = sessionUserFixture();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/profile" && init?.method === "PATCH") {
          return jsonResponse(200, { user: { ...user, name: "Updated Name" } });
        }
        return jsonResponse(404, { error: "not found" });
      }),
    );
    const { tree } = renderWithProviders(
      <Routes>
        <Route path="/" element={<ProfilePage />} />
      </Routes>,
    );
    render(tree);
    await screen.findByDisplayValue("Admin");
    const nameInput = screen.getByLabelText("Full name");
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Updated Name");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Your profile has been updated.")).toBeInTheDocument();
  });

  it("links to the existing Change Password page", async () => {
    renderProfile(sessionUserFixture());
    await screen.findByDisplayValue("Admin");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(screen.getByText("change-password-page")).toBeInTheDocument());
  });
});
