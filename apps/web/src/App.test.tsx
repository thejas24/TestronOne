import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("renders the foundation page and reflects an unauthenticated, healthy backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        if (url === "/api/health") {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ "content-type": "application/json" }),
            json: async () => ({ ok: true }),
          } as Response;
        }
        return {
          ok: false,
          status: 401,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ error: "Unauthorized" }),
        } as Response;
      }),
    );

    render(<App />);

    expect(screen.getByText("Testron ONE — editable frontend foundation")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Healthy")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText("Not signed in")).toBeInTheDocument());
  });
});
