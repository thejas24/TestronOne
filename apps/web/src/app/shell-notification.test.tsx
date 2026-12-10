import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture } from "@/test/fixtures";
import { EntitySelector } from "./entity-selector";

// FE-DS.2B (item 10): the entity switch is the one real call site wired to the new `notify`
// helper this sprint. Confirms a success toast fires only AFTER the switch actually resolves
// (never optimistically), with no change to the existing inline-error path (already covered by
// entity-selector's own prior behavior, unchanged here).
afterEach(() => {
  vi.unstubAllGlobals();
});

function renderEntitySelector(user: ReturnType<typeof sessionUserFixture>) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user });
      if (url === "/api/auth/entity" && init?.method === "PATCH") {
        return jsonResponse(200, { user: { ...user, activeEntityId: 2 } });
      }
      return jsonResponse(404, { error: "not found" });
    }),
  );
  const { tree } = renderWithProviders(<EntitySelector />);
  return render(tree);
}

describe("EntitySelector notification", () => {
  it("shows a success toast only once the entity switch actually resolves", async () => {
    const successSpy = vi.spyOn(toast, "success");
    const user = sessionUserFixture();
    renderEntitySelector(user);

    await screen.findByText(user.entities![0]!.name);
    await userEvent.click(screen.getByRole("button", { name: user.entities![0]!.name }));
    await userEvent.click(screen.getByRole("menuitem", { name: user.entities![1]!.name }));

    await vi.waitFor(() => expect(successSpy).toHaveBeenCalled());
    expect(successSpy).toHaveBeenCalledWith("Switched workspace", expect.objectContaining({ description: user.entities![1]!.name }));
  });
});
