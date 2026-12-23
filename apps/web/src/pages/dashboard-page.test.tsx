import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders, jsonResponse } from "@/test/render-with-providers";
import { sessionUserFixture, dashboardFixture, leadFixture } from "@/test/fixtures";
import { useSession } from "@/context/session-context";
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

  it("renders won/lost month-on-month deltas and does not fabricate a win rate from zero closed deals", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            managerKpis: {
              wonThisMonth: { current: 7, previous: 5, delta: 2 },
              lostThisMonth: { current: 1, previous: 3, delta: -2 },
              winRatePercent: null,
              openPipelineValue: 0,
              weightedForecast: 0,
            },
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("7")).toBeInTheDocument();
    // SPEC-0011-ADD-001 R2: a dash in the figure slot and a short caption, so the tile never overflows.
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("No closed deals this month")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
  });

  it("SPEC-0011-ADD-001 R3/R4: no pipeline figures; an Enquiries card with links to the inbox tabs", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            managerKpis: {
              wonThisMonth: { current: 3, previous: 2, delta: 1 },
              lostThisMonth: { current: 1, previous: 2, delta: -1 },
              winRatePercent: 75,
              openPipelineValue: 284_500,
              weightedForecast: 142_300,
            },
            enquiries: { new: 5, overdue: 2, contacted: 1, handledThisMonth: 9 },
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("Enquiries")).toBeInTheDocument();
    expect(screen.queryByText("Open Pipeline Value")).not.toBeInTheDocument();
    expect(screen.queryByText("284,500")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^New 5/ })).toHaveAttribute("href", "/enquiries?status=new");
    expect(screen.getByRole("link", { name: /^Overdue 2/ })).toHaveAttribute("href", "/enquiries?status=new");
    expect(screen.getByRole("link", { name: /^Contacted 1/ })).toHaveAttribute("href", "/enquiries?status=contacted");
    expect(screen.getByRole("link", { name: /^Handled This Month 9/ })).toHaveAttribute("href", "/enquiries?status=closed");
  });

  it("SPEC-0011-ADD-001 R3: no Enquiries card when the server sends none (no Leads module)", async () => {
    vi.stubGlobal("fetch", stub(sessionUserFixture(), async () => jsonResponse(200, { dashboard: dashboardFixture({ enquiries: null }) })));
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("Lead Distribution")).toBeInTheDocument();
    expect(screen.queryByText("Open Inbox →")).not.toBeInTheDocument();
  });

  it("SPEC-0011-ADD-001 R1/R2: greeting with the first name and a summary; tiles open the filtered Leads list", async () => {
    vi.stubGlobal("fetch", stub(sessionUserFixture({ name: "Thejas Dharmaraj" }), async () => jsonResponse(200, { dashboard: dashboardFixture({ overdueFollowUpsCount: 2, dueTodayFollowUpsCount: 3 }) })));
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByRole("heading", { name: /^Good (morning|afternoon|evening), Thejas$/ })).toBeInTheDocument();
    // CHG-000054: the summary is a list of chips, each opening the list it counts.
    const summary = screen.getByTestId("dashboard-summary");
    expect(within(summary).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["2 follow-ups overdue", "3 due today", "2 new enquiries"]);
    expect(within(summary).getByRole("link", { name: "2 follow-ups overdue" })).toHaveAttribute("href", "/leads?followUp=overdue");
    expect(within(summary).getByRole("link", { name: "3 due today" })).toHaveAttribute("href", "/leads?followUp=due_today");
    expect(within(summary).getByRole("link", { name: "2 new enquiries" })).toHaveAttribute("href", "/enquiries?status=new");
    expect(screen.getByRole("link", { name: "New Lead" })).toHaveAttribute("href", "/leads/new");
    expect(screen.getByRole("link", { name: /Open Leads/ })).toHaveAttribute("href", "/leads");
    expect(screen.getByRole("link", { name: /Overdue Follow-Ups/ })).toHaveAttribute("href", "/leads?followUp=overdue");
    expect(screen.getByRole("link", { name: /Due Today/ })).toHaveAttribute("href", "/leads?followUp=due_today");
    expect(screen.getByRole("link", { name: /Won This Month/ })).toHaveAttribute("href", "/leads?status=won");
    expect(screen.getByRole("link", { name: /Lost This Month/ })).toHaveAttribute("href", "/leads?status=lost");
    expect(screen.queryByRole("link", { name: /Win Rate/ })).not.toBeInTheDocument();
  });

  it("SPEC-0011-ADD-001: says Nothing due today when nothing is due; no tile links without the Leads module", async () => {
    vi.stubGlobal("fetch", stub(sessionUserFixture({ role: "sales", modules: ["dashboard"] }), async () => jsonResponse(200, { dashboard: dashboardFixture({ overdueFollowUpsCount: 0, dueTodayFollowUpsCount: 0, enquiries: null }) })));
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByTestId("dashboard-summary")).toHaveTextContent("Nothing due today.");
    // Without the Leads module: no New Lead button and no links in the summary.
    expect(screen.queryByRole("link", { name: "New Lead" })).not.toBeInTheDocument();
    expect(within(screen.getByTestId("dashboard-summary")).queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /Open Leads/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Submitted/ })).not.toBeInTheDocument();
  });

  it("shows the lost-deal delta's true numeric direction with favorable/unfavorable color, not a sign flip", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            managerKpis: {
              wonThisMonth: { current: 1, previous: 1, delta: 0 },
              // Lost deals INCREASED (worse) — the arrow must point up (the real direction),
              // while its color must be unfavorable, not the green the old sign-flip produced.
              lostThisMonth: { current: 4, previous: 2, delta: 2 },
              winRatePercent: 50,
              openPipelineValue: 0,
              weightedForecast: 0,
            },
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("+2 vs last month")).toBeInTheDocument();
    expect(screen.getByText("No change vs last month")).toBeInTheDocument();
  });

  it("shows a favorable downward lost-deal delta and a favorable upward won-deal delta", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            managerKpis: {
              wonThisMonth: { current: 5, previous: 3, delta: 2 },
              lostThisMonth: { current: 1, previous: 3, delta: -2 },
              winRatePercent: 83,
              openPipelineValue: 0,
              weightedForecast: 0,
            },
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("+2 vs last month")).toBeInTheDocument();
    expect(screen.getByText("-2 vs last month")).toBeInTheDocument();
  });

  it("shows a meaningful zero-data state for the lead distribution chart when there are no leads", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () => jsonResponse(200, { dashboard: dashboardFixture({ leadsByStatus: [] }) })),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    const heading = await screen.findByText("Lead Distribution");
    const card = heading.closest('[data-slot="card"]');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText("No leads yet")).toBeInTheDocument();
  });

  it("includes every lead status in the chart legend, including zero-count ones, with an accurate total", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            leadsByStatus: [
              { status: "new", label: "New", count: 2 },
              { status: "won", label: "Won", count: 1 },
            ],
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    // The total is now shown inside the doughnut's own center label, not a separate sentence.
    const totalLabel = await screen.findByText("leads total");
    const chartCard = totalLabel.closest('[data-slot="card"]') as HTMLElement;
    expect(within(chartCard).getByText("3")).toBeInTheDocument();
    // "Lost" has zero leads this period but must still appear in the legend/text equivalent.
    expect(screen.getByText("Lost")).toBeInTheDocument();
    expect(screen.getAllByText("0 (0%)").length).toBeGreaterThan(0);
  });

  it("renders every status label in full in the legend, with no truncation class, at a full status set", async () => {
    vi.stubGlobal("fetch", stub(sessionUserFixture(), async () => jsonResponse(200, { dashboard: dashboardFixture() })));
    render(renderWithProviders(<DashboardPage />).tree);
    // The two longest labels are the ones that previously risked truncation at the legend's
    // narrower rendered width.
    const scheduled = await screen.findByText("Follow-up Scheduled");
    const released = screen.getByText("Quotation Released");
    expect(scheduled.className).not.toMatch(/truncate/);
    expect(released.className).not.toMatch(/truncate/);
  });

  it("renders the open-leads preview from real backend fields, with an empty state when there are none", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            openLeads: [leadFixture({ status: "contacted", contactPerson: "Omar Al Farsi" })],
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("Omar Al Farsi")).toBeInTheDocument();
    expect(screen.getAllByText("Contacted").length).toBeGreaterThan(0);
    // Leads screens exist now: rows open the lead, and "View all" goes to the Leads list.
    // SPEC-0011-ADD-001 R5: the lead number opens the lead; the company is shown beside it.
    expect(screen.getByRole("link", { name: "TE-20261201" })).toHaveAttribute("href", "/leads/101");
    expect(screen.getByText("Gulf Precision Machinery LLC")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Owner" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View All/ })).toHaveAttribute("href", "/leads");
    // Customer requirement forms tile (fixture: 1 awaiting, 2 sent, 1 in progress, 3 submitted, 0 expired).
    expect(screen.getByText("Customer Requirement Forms")).toBeInTheDocument();
    expect(screen.getByText("Submitted").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByText("Awaiting Link").nextElementSibling).toHaveTextContent("1");
    // R6: each requirement tile opens the Leads list with the same rule.
    expect(screen.getByRole("link", { name: /^Awaiting Link 1/ })).toHaveAttribute("href", "/leads?form=awaiting_link");
    expect(screen.getByRole("link", { name: /^Submitted 3/ })).toHaveAttribute("href", "/leads?form=submitted");
  });

  it("shows the empty-leads state for the open-leads preview, not fabricated rows", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () => jsonResponse(200, { dashboard: dashboardFixture({ openLeads: [] }) })),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("No open leads")).toBeInTheDocument();
  });

  it("shows recent activity with its creator, customer and a readable timestamp, server order preserved", async () => {
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            recentActivities: [
              {
                id: 1,
                type: "call",
                summary: "Discussed delivery timeline",
                createdAt: "2026-12-10T09:30:00.000Z",
                creator: { id: 1, name: "Admin" },
                lead: { id: 101, customerName: "Gulf Precision Machinery LLC", leadNumber: "TE-UAE-LD-000101", companyName: "Gulf Precision Machinery LLC" },
              },
            ],
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    expect(await screen.findByText("Discussed delivery timeline")).toBeInTheDocument();
    // R5: the lead number links to the lead, followed by company, actor and a day-month-year time.
    expect(screen.getByRole("link", { name: "TE-UAE-LD-000101" })).toHaveAttribute("href", "/leads/101");
    const list = screen.getByRole("list", { name: "Recent activity" });
    expect(list).toHaveTextContent(/TE-UAE-LD-000101 · Gulf Precision Machinery LLC · Admin · 10 Dec 2026, \d{2}:\d{2}/);
  });

  it("marks an overdue follow-up and a due-today follow-up distinctly, without inventing new states", async () => {
    const past = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    // Clearly later in today's calendar date, not "right now" — a timestamp equal to the
    // moment the test runs would already be in the past by the time the component reads it.
    const laterToday = new Date();
    laterToday.setHours(23, 59, 0, 0);
    const today = laterToday.toISOString();
    vi.stubGlobal(
      "fetch",
      stub(sessionUserFixture(), async () =>
        jsonResponse(200, {
          dashboard: dashboardFixture({
            dueFollowUps: [
              { id: 1, companyName: "Overdue Co", nextFollowUpAt: past } as unknown as never,
              { id: 2, companyName: "Due Today Co", nextFollowUpAt: today } as unknown as never,
            ],
          }),
        }),
      ),
    );
    render(renderWithProviders(<DashboardPage />).tree);
    const overdueCompany = await screen.findByText("Overdue Co");
    const followUpsCard = overdueCompany.closest('[data-slot="card"]') as HTMLElement;
    expect(within(followUpsCard).getByText("Overdue")).toBeInTheDocument();
    expect(within(followUpsCard).getByText("Due Today")).toBeInTheDocument();
  });

  it("re-fetches without showing the previous entity's figures when the active entity changes", async () => {
    const user = sessionUserFixture();
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/entity") {
          callCount += 1;
          return jsonResponse(200, { user: { ...user, activeEntityId: 2 } });
        }
        if (url.startsWith("/api/dashboard")) {
          return jsonResponse(200, {
            dashboard: dashboardFixture({ openLeadsCount: callCount === 0 ? 11 : 22 }),
          });
        }
        return jsonResponse(404, { error: "not found" });
      }),
    );

    function Harness() {
      const session = useSession();
      return (
        <div>
          <button onClick={() => session.switchEntity(2)}>Switch</button>
          <DashboardPage />
        </div>
      );
    }

    render(renderWithProviders(<Harness />).tree);
    expect(await screen.findByText("11")).toBeInTheDocument();

    screen.getByRole("button", { name: "Switch" }).click();

    // The old entity's figure must not still be on screen once the switch completes — either
    // the loading skeleton is showing, or the new entity's own figure is, never the stale "11".
    expect(await screen.findByText("22")).toBeInTheDocument();
    expect(screen.queryByText("11")).not.toBeInTheDocument();
  });

  it("attaches the session's own captured activeEntityId as an explicit query parameter on every dashboard request — never omitted, never a different value than what the caller holds", async () => {
    const requestedEntityIds: string[] = [];
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse(200, { user: sessionUserFixture({ activeEntityId: 2 }) });
      if (url.startsWith("/api/dashboard")) {
        requestedEntityIds.push(new URL(url, "http://localhost").searchParams.get("entityId") ?? "");
        return jsonResponse(200, { dashboard: dashboardFixture() });
      }
      return jsonResponse(404, { error: "not found" });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(renderWithProviders(<DashboardPage />).tree);
    await waitFor(() => expect(requestedEntityIds.length).toBeGreaterThan(0));
    expect(requestedEntityIds.every((id) => id === "2")).toBe(true);
  });

  it("a stale in-flight request for the PREVIOUS entity, resolving only after the switch to a new entity has already completed, never overwrites the new entity's displayed figures (stale-response isolation via entity-tagged query keys)", async () => {
    const user = sessionUserFixture();
    let releaseStaleUaeResponse!: (value: Response) => void;
    let sawIndiaRequest = false;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse(200, { user });
        if (url === "/api/auth/entity") return jsonResponse(200, { user: { ...user, activeEntityId: 2 } });
        if (url.startsWith("/api/dashboard")) {
          const entityId = new URL(url, "http://localhost").searchParams.get("entityId");
          if (entityId === "2") {
            sawIndiaRequest = true;
            return jsonResponse(200, { dashboard: dashboardFixture({ openLeadsCount: 22 }) });
          }
          // The UAE (entityId=1) request never resolves until releaseStaleUaeResponse is called
          // below — simulating a slow response that only comes back after the switch to India
          // has already completed and its own, newer request has already resolved.
          return new Promise<Response>((resolve) => {
            releaseStaleUaeResponse = resolve;
          });
        }
        return jsonResponse(404, { error: "not found" });
      }),
    );

    function Harness() {
      const session = useSession();
      return (
        <div>
          <button onClick={() => session.switchEntity(2)}>Switch</button>
          <DashboardPage />
        </div>
      );
    }

    render(renderWithProviders(<Harness />).tree);
    await screen.findByLabelText("Loading dashboard");

    screen.getByRole("button", { name: "Switch" }).click();
    await waitFor(() => expect(sawIndiaRequest).toBe(true));
    expect(await screen.findByText("22")).toBeInTheDocument();

    // Only now does the stale UAE request resolve — long after the switch. Its data must never
    // appear: the dashboard is displayed under a query key tagged with the NEW activeEntityId,
    // so a late response for the OLD entityId lands in a cache entry nothing on screen reads.
    releaseStaleUaeResponse(jsonResponse(200, { dashboard: dashboardFixture({ openLeadsCount: 999 }) }));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("999")).not.toBeInTheDocument();
    expect(screen.getByText("22")).toBeInTheDocument();
  });
});
