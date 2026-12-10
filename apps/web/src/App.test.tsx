import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
});

function unauthenticatedFetch() {
  return vi.fn().mockResolvedValue({
    ok: false,
    status: 401,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => ({ error: "Unauthorized" }),
  } as Response);
}

describe("App", () => {
  it("redirects an unauthenticated visitor to the login page", async () => {
    vi.stubGlobal("fetch", unauthenticatedFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Testron ONE" })).toBeInTheDocument());
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });
});
