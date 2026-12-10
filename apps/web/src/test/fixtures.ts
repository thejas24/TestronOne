import type { DashboardStats, SessionUser } from "@testron/shared";

export function sessionUserFixture(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: 1,
    name: "Admin",
    email: "admin@local.test",
    role: "super_admin",
    jobTitle: "",
    mustChangePassword: false,
    modules: ["dashboard"],
    canSwitchEntity: true,
    activeEntityId: 1,
    entities: [
      { id: 1, code: "uae", name: "Testron Engineering FZC LLC (UAE)" },
      { id: 2, code: "india", name: "Testron Engineering (India)" },
    ],
    ...overrides,
  };
}

export function dashboardFixture(overrides: Partial<DashboardStats> = {}): DashboardStats {
  return {
    openLeadsCount: 3,
    overdueFollowUpsCount: 1,
    dueTodayFollowUpsCount: 0,
    openLeads: [],
    leadsByStatus: [{ status: "new", label: "New", count: 3 }],
    dueFollowUps: [],
    recentActivities: [],
    managerKpis: {
      wonThisMonth: { current: 1, previous: 0, delta: 1 },
      lostThisMonth: { current: 0, previous: 0, delta: 0 },
      winRatePercent: 100,
      openPipelineValue: 50000,
      weightedForecast: 25000,
    },
    ...overrides,
  };
}
