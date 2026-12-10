import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, useSession } from "./session-context";

function Probe() {
  const session = useSession();
  if (session.isLoading) return <span>loading</span>;
  return <span>{session.isAuthenticated ? `signed-in:${session.user?.email}` : "signed-out"}</span>;
}

function renderWithProviders() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SessionProvider", () => {
  it("treats a 401 from GET /api/auth/me as a quiet signed-out state, not an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ error: "Unauthorized" }),
      } as Response),
    );
    renderWithProviders();
    await waitFor(() => expect(screen.getByText("signed-out")).toBeInTheDocument());
  });

  it("exposes the signed-in user from GET /api/auth/me", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          user: {
            id: 1,
            name: "Admin",
            email: "admin@local.test",
            role: "super_admin",
            jobTitle: "",
            mustChangePassword: false,
            modules: [],
            canSwitchEntity: true,
            activeEntityId: 1,
            entities: [{ id: 1, code: "uae", name: "Testron Engineering FZC LLC (UAE)" }],
          },
        }),
      } as Response),
    );
    renderWithProviders();
    await waitFor(() => expect(screen.getByText("signed-in:admin@local.test")).toBeInTheDocument());
  });
});
