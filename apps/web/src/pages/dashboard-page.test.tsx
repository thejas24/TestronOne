import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture, dashboardFixture } from "@/test/fixtures";
import { DashboardPage } from "./dashboard-page";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stub(user: ReturnType<typeof sessionUserFixture>, dashboardResponse: () => Promise<Response>) {
  return vi.fn().mockImplementation(async (url: string) => {
    if (url === "/api/auth/me") return jsonResponse(200, { user });
    if (url.startsWith("/api/dashboard")) return dashboardResponse();
    return jsonResponse(404, { error: "not found" });
  });
}

describe("DashboardPage", () => {
  it("shows an empty-entity state when no entity is active, without calling the dashboard API", async () => {
    const dashboardCall = vi.fn();
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture({ activeEntityId: undefined }), async () => {
        dashboardCall();
        return jsonResponse(200, { dashboard: dashboardFixture() });
      }),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("No active entity")).toBeInTheDocument();
    expect(dashboardCall).not.toHaveBeenCalled();
  });

  it("shows a loading state while the dashboard request is in flight", async () => {
    let resolve!: (value: Response) => void;
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), () => new Promise<Response>((r) => (resolve = r))),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByLabelText("Loading dashboard")).toBeInTheDocument();
    resolve(jsonResponse(200, { dashboard: dashboardFixture() }));
  });

  it("shows a permission-denied message on a 403 from the dashboard API", async () => {
    vi.stubGlobal("fetch", stub(sessionUserFixture(), async () => jsonResponse(403, { error: "Forbidden" })));
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("You do not have access to the dashboard.")).toBeInTheDocument();
  });

  it("renders real metrics from the existing DashboardStats response shape", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            openLeadsCount: 7,
            dueFollowUps: [
              {
                id: 1,
                companyName: "Gulf Precision Machinery LLC",
                nextFollowUpAt: "2026-12-11T00:00:00.000Z",
              } as unknown as never,
            ],
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("7")).toBeInTheDocument();
    expect(await screen.findByText("Gulf Precision Machinery LLC")).toBeInTheDocument();
  });

  it("shows an empty state when there are no leads yet, rather than fabricating sample data", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () => jsonResponse(200, { dashboard: dashboardFixture({ openLeadsCount: 0, leadsByStatus: [] }) })),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    await waitFor(() => expect(screen.getByText("No leads yet")).toBeInTheDocument());
  });
});
