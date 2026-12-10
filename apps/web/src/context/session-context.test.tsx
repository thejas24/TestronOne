import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, useSession } from "./session-context";
import { sessionUserFixture } from "@/test/fixtures";
import { jsonResponse } from "@/test/render-with-providers";

function Probe() {
  const session = useSession();
  if (session.isLoading) return <span>loading</span>;
  return <span>{session.isAuthenticated ? `signed-in:${session.user?.email}` : "signed-out"}</span>;
}

function renderWithProviders(children = <Probe />) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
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

  it("logout clears the session and every other cached query", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture() });
        if (url === "/api/auth/logout" && init?.method === "POST") return jsonResponse(200, { ok: true });
        return jsonResponse(404, { error: "not found" });
      }),
    );

    function LogoutProbe() {
      const session = useSession();
      return (
        <div>
          <span>{session.isAuthenticated ? "signed-in" : "signed-out"}</span>
          <button onClick={() => session.logout()}>do-logout</button>
        </div>
      );
    }

    const { queryClient } = renderWithProviders(<LogoutProbe />);
    await waitFor(() => expect(screen.getByText("signed-in")).toBeInTheDocument());

    // A cache entry with no mounted observer — isolates "was it removed" from "did an
    // active useQuery hook immediately refetch it", which a still-rendering probe would.
    queryClient.setQueryData(["leads", 1], ["lead-a"]);
    expect(queryClient.getQueryData(["leads", 1])).toEqual(["lead-a"]);

    await userEvent.click(screen.getByText("do-logout"));

    await waitFor(() => expect(screen.getByText("signed-out")).toBeInTheDocument());
    expect(queryClient.getQueryData(["leads", 1])).toBeUndefined();
  });

  it("clears every entity-scoped cache on a successful entity switch, so stale data cannot be shown under the new entity", async () => {
    const user = sessionUserFixture();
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

    function SwitchProbe() {
      const session = useSession();
      return (
        <div>
          <span>active:{session.activeEntityId}</span>
          <button onClick={() => session.switchEntity(2)}>switch</button>
        </div>
      );
    }

    const { queryClient } = renderWithProviders(<SwitchProbe />);
    await waitFor(() => expect(screen.getByText("active:1")).toBeInTheDocument());

    // Simulates a lead list fetched while UAE (entity 1) was active — must not survive the
    // switch to India (entity 2), or a stale UAE record could be shown under India's context.
    queryClient.setQueryData(["leads", 1], ["stale-for-uae"]);

    await userEvent.click(screen.getByText("switch"));

    await waitFor(() => expect(screen.getByText("active:2")).toBeInTheDocument());
    expect(queryClient.getQueryData(["leads", 1])).toBeUndefined();
  });
});
