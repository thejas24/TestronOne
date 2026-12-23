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

type Fixture = ReturnType<typeof sessionUserFixture>;

function renderProfile(user: Fixture, patch?: (body: unknown) => Response | Promise<Response>) {
  const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === "/api/auth/me") return jsonResponse(200, { user });
    if (url === "/api/auth/profile" && init?.method === "PATCH" && patch) return patch(JSON.parse(String(init.body)));
    return jsonResponse(404, { error: "not found" });
  });
  vi.stubGlobal("fetch", fetchMock);
  const { tree } = renderWithProviders(
    <Routes>
      <Route path="/" element={<ProfilePage />} />
      <Route path="/change-password" element={<div>change-password-page</div>} />
    </Routes>,
  );
  render(tree);
  return fetchMock;
}

const personal = () => screen.getByRole("heading", { name: "Personal Information" }).closest("[data-slot=card]") as HTMLElement;

describe("ProfilePage", () => {
  it("shows the account as text first, with no inputs until Edit", async () => {
    renderProfile(
      sessionUserFixture({ name: "Priya Sharma", email: "priya@local.test", jobTitle: "Operations Manager", role: "admin", modules: ["dashboard", "leads"] }),
    );
    expect(await screen.findByRole("heading", { level: 2, name: "Priya Sharma" })).toBeInTheDocument();
    expect(screen.getAllByText("Operations Manager").length).toBeGreaterThan(0);
    expect(screen.getAllByText("priya@local.test").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    // Role, status, entities and modules never get a form control.
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
    expect(screen.getByText(/managed by an Admin/)).toBeInTheDocument();
  });

  it("lists entities with codes, marks the current one, and shows module icon chips with a count", async () => {
    renderProfile(sessionUserFixture({ role: "admin", modules: ["dashboard", "leads"] }));
    const entities = await screen.findByRole("list", { name: "Assigned entities" });
    const items = within(entities).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(entities).getByText("Testron Engineering FZC LLC (UAE)")).toBeInTheDocument();
    expect(within(entities).getByText("Testron Engineering (India)")).toBeInTheDocument();
    expect(within(entities).getAllByText("Current")).toHaveLength(1);
    const modules = screen.getByRole("list", { name: "Your modules" });
    expect(within(modules).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Dashboard", "Leads"]);
    expect(screen.getByText("2 of 8")).toBeInTheDocument();
    expect(screen.getByText("Need more access? Ask an Admin.")).toBeInTheDocument();
  });

  it("renders correctly with no entity, without fabricating an assignment", async () => {
    renderProfile(sessionUserFixture({ activeEntityId: undefined, entities: [] }));
    expect(await screen.findByText("None assigned")).toBeInTheDocument();
  });

  it("shows every module for a Super Admin", async () => {
    renderProfile(sessionUserFixture({ role: "super_admin", modules: [] }));
    const modules = await screen.findByRole("list", { name: "Your modules" });
    expect(within(modules).getAllByRole("listitem")).toHaveLength(8);
    expect(screen.getByText("All modules")).toBeInTheDocument();
    expect(screen.getByText("As a Super Admin you have every module.")).toBeInTheDocument();
  });

  it("edits the name and designation through the existing profile API, then returns to view", async () => {
    const user = sessionUserFixture();
    const bodies: unknown[] = [];
    renderProfile(user, (body) => {
      bodies.push(body);
      return jsonResponse(200, { user: { ...user, name: "Updated Name" } });
    });
    await userEvent.click(await screen.findByRole("button", { name: "Edit personal information" }));
    const save = within(personal()).getByRole("button", { name: "Save Changes" });
    expect(save).toBeDisabled(); // nothing changed yet
    const nameInput = screen.getByLabelText("Full Name");
    expect(nameInput).toHaveFocus();
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Updated Name");
    await userEvent.click(save);
    expect(await screen.findByText("Your profile has been updated.")).toBeInTheDocument();
    expect(bodies).toEqual([{ name: "Updated Name", jobTitle: user.jobTitle }]);
    expect(screen.queryByLabelText("Full Name")).not.toBeInTheDocument();
  });

  it("Cancel and Escape leave without saving; an empty name is refused", async () => {
    const fetchMock = renderProfile(sessionUserFixture({ name: "Kept Name" }), () => jsonResponse(500, {}));
    await userEvent.click(await screen.findByRole("button", { name: "Edit personal information" }));
    await userEvent.clear(screen.getByLabelText("Full Name"));
    await userEvent.click(within(personal()).getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    await userEvent.click(within(personal()).getByRole("button", { name: "Cancel" }));
    expect(within(personal()).getByText("Kept Name")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit personal information" }));
    expect(screen.getByLabelText("Full Name")).toHaveValue("Kept Name");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByLabelText("Full Name")).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/auth/profile")).toBe(false);
  });

  it("links to the Change Password page", async () => {
    renderProfile(sessionUserFixture());
    await userEvent.click(await screen.findByRole("button", { name: "Change Password" }));
    await waitFor(() => expect(screen.getByText("change-password-page")).toBeInTheDocument());
  });
});
