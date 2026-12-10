import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { EntitySelector } from "./entity-selector";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubMe(user: ReturnType<typeof sessionUserFixture> | null) {
  return vi.fn().mockImplementation(async (url: string) => {
    if (url === "/api/auth/me") {
      return user ? jsonResponse(200, { user }) : jsonResponse(401, { error: "Unauthorized" });
    }
    return jsonResponse(404, { error: "not found" });
  });
}

describe("EntitySelector", () => {
  it("is visible and shows a clear message when no entity access is configured", async () => {
    vi.stubGlobal("fetch", stubMe(sessionUserFixture({ entities: [], activeEntityId: undefined, canSwitchEntity: false })));
    render(renderWithProviders(<EntitySelector />).tree);
    expect(await screen.findByText("No entity access configured")).toBeInTheDocument();
  });

  it("is visible (not hidden) when entities exist but none is currently active", async () => {
    vi.stubGlobal(
      "fetch",
      stubMe(sessionUserFixture({ activeEntityId: undefined, canSwitchEntity: true })),
    );
    render(renderWithProviders(<EntitySelector />).tree);
    expect(await screen.findByText("Select an entity")).toBeInTheDocument();
  });

  it("shows the single entity name without a switcher when only one entity is granted", async () => {
    vi.stubGlobal(
      "fetch",
      stubMe(
        sessionUserFixture({
          entities: [{ id: 1, code: "uae", name: "Testron Engineering FZC LLC (UAE)" }],
          activeEntityId: 1,
          canSwitchEntity: false,
        }),
      ),
    );
    render(renderWithProviders(<EntitySelector />).tree);
    expect(await screen.findByText("Testron Engineering FZC LLC (UAE)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { expanded: false })).not.toBeInTheDocument();
  });

  it("switches entities successfully and updates the displayed selection", async () => {
    const user = sessionUserFixture();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/entity" && init?.method === "PATCH") {
          return jsonResponse(200, { user: { ...user, activeEntityId: 2 } });
        }
        return url === "/api/auth/me" ? jsonResponse(200, { user }) : jsonResponse(404, { error: "not found" });
      }),
    );
    render(renderWithProviders(<EntitySelector />).tree);
    await screen.findByText("Testron Engineering FZC LLC (UAE)");
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByText("Testron Engineering (India) (current)".replace(" (current)", "")));
    await waitFor(() => expect(screen.getByText("Testron Engineering (India)")).toBeInTheDocument());
  });

  it("shows an inline error and leaves the current selection unchanged on a rejected switch", async () => {
    const user = sessionUserFixture();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/entity" && init?.method === "PATCH") {
          return jsonResponse(403, { error: "This entity is not currently active.", field: "entityId" });
        }
        return url === "/api/auth/me" ? jsonResponse(200, { user }) : jsonResponse(404, { error: "not found" });
      }),
    );
    render(renderWithProviders(<EntitySelector />).tree);
    await screen.findByText("Testron Engineering FZC LLC (UAE)");
    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByText("Testron Engineering (India)"));
    expect(await screen.findByRole("alert")).toHaveTextContent("This entity is not currently active.");
    // Selection must NOT have silently changed to India after the rejection.
    expect(screen.getByText("Testron Engineering FZC LLC (UAE)")).toBeInTheDocument();
  });
});
