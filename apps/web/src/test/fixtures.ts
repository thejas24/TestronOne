import type { DashboardStats, Lead, SessionUser } from "@testron/shared";

export function leadFixture(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 101,
    leadNumber: "TE-20261201",
    companyId: 1,
    customerName: "Gulf Precision Machinery LLC",
    companyName: "Gulf Precision Machinery LLC",
    companyAddress: "",
    city: "Dubai",
    state: "",
    country: "UAE",
    contactPerson: "Omar Al Farsi",
    contactPersonDesignation: "Procurement Manager",
    email: "",
    phone: "",
    website: "",
    industryType: "",
    reference: "",
    status: "new",
    ownerId: 1,
    owner: { id: 1, name: "Admin" },
    notes: null,
    nextFollowUpAt: null,
    followUpTimezone: null,
    lostReason: null,
    lostReasonNotes: null,
    dealValueMinor: null,
    dealCurrency: null,
    source: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    allowedTransitions: [],
    unread: false,
    requirementTypes: [],
    ...overrides,
  };
}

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
    requirementForms: { awaitingLink: 1, sent: 2, inProgress: 1, submitted: 3, expired: 0 },
    enquiries: { new: 2, overdue: 1, contacted: 1, handledThisMonth: 4 },
    ...overrides,
  };
}
