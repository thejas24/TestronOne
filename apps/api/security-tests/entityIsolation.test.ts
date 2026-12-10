import type { Server } from "node:http";
import request from "supertest";
import { CookieAccessInfo } from "cookiejar";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { refreshEntityCache } from "../src/lib/entity.js";
import { assertActorStillAuthorized, StaleActorAuthorizationError } from "../src/lib/staleActorAuthorization.js";
import { syncModuleGrantsForRole, grantModules, grantAllEntityAccess } from "../src/lib/userPermissions.js";
import { applyAdminTierChange } from "../src/lib/lastAdmin.js";
import { seedSecurityTestData, type SeededContext } from "./fixtures/seedSecurityTestData.js";
import { PERSONAS, TEST_PASSWORD, type PersonaKey } from "./fixtures/personas.js";
import { buildTestApp, closeTestServer, loginAs, refreshCsrfToken } from "./setup/testApp.js";

let ctx: SeededContext;
let app: Server;

beforeAll(async () => {
  app = await buildTestApp();
  ctx = await seedSecurityTestData();
  // The app's in-memory entity cache (lib/entity.ts) is normally populated by a boot migrator
  // that createApp() deliberately never runs (see testApp.ts). Populate it explicitly here so
  // routes that read it (e.g. quotation defaults/PDF) see the fixture entities.
  await refreshEntityCache();
});

afterAll(async () => {
  await closeTestServer(app);
});

function emailOf(key: PersonaKey): string {
  const found = PERSONAS.find((p) => p.key === key);
  if (!found) throw new Error(`Unknown persona ${key}`);
  return found.email;
}

/** Issues a fresh CSRF cookie+token pair with no prior session, for a one-off unauthenticated POST. */
async function anonymousCsrf(): Promise<{ cookieHeader: string; csrfToken: string }> {
  const probe = await request(app).get("/api/auth/me");
  const rawSetCookie = probe.headers["set-cookie"];
  const list: string[] = Array.isArray(rawSetCookie) ? rawSetCookie : rawSetCookie ? [rawSetCookie] : [];
  const csrfMatch = list.map((c) => /^testron\.csrf=([^;]+)/.exec(c)).find(Boolean);
  return {
    cookieHeader: list.map((c) => c.split(";")[0]).join("; "),
    csrfToken: csrfMatch ? decodeURIComponent(csrfMatch[1]!) : "",
  };
}

describe("1. Authentication and session baseline", () => {
  it("case 1: inactive user cannot log in", async () => {
    const { cookieHeader, csrfToken } = await anonymousCsrf();
    const res = await request(app)
      .post("/api/auth/login")
      .set("Cookie", cookieHeader)
      .set("X-CSRF-Token", csrfToken)
      .send({ email: emailOf("inactive"), password: TEST_PASSWORD });
    expect(res.status).toBe(401);
  });

  it("case 2: wrong password returns a generic 401, no user-existence disclosure", async () => {
    const { cookieHeader, csrfToken } = await anonymousCsrf();
    const res = await request(app)
      .post("/api/auth/login")
      .set("Cookie", cookieHeader)
      .set("X-CSRF-Token", csrfToken)
      .send({ email: emailOf("adminUae"), password: "wrong-password" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });

  it("case 3: unauthenticated request to /api/auth/me is rejected", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("case 3b: unauthenticated request to an entity-gated route is rejected before any entity check", async () => {
    const res = await request(app).get("/api/dashboard");
    expect(res.status).toBe(401);
  });
});

describe("2. CSRF enforcement", () => {
  it("rejects a state-changing request with no CSRF token", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.patch("/api/auth/entity").send({ entityId: ctx.entityIds.uae });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/session expired/i);
  });

  it("accepts the same request once the correct CSRF token header is supplied", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
    expect(res.status).toBe(200);
  });
});

describe("3. Entity switching and default selection", () => {
  it("case 4: cannot switch to an entity not granted", async () => {
    const agent = await loginAs(app, emailOf("salesIndia"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
    expect(res.status).toBe(403);
  });

  it("case 5: super admin can switch between both granted entities", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.india });
    expect(res.status).toBe(200);
    expect(res.body.user.activeEntityId).toBe(ctx.entityIds.india);
  });

  it("default entity on login is the lowest granted entity id", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const me = await agent.get("/api/auth/me");
    expect(me.body.user.activeEntityId).toBe(ctx.entityIds.uae);
  });
});

describe("4. Lead entity and ownership isolation", () => {
  it("case 7: sales sees only own-entity, own-owner leads", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    const res = await agent.get("/api/leads");
    expect(res.status).toBe(200);
    for (const lead of res.body.leads) {
      expect(lead.entityId).toBe(ctx.entityIds.uae);
    }
  });

  it("case 8: admin sees all leads in their active entity regardless of owner", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/leads");
    expect(res.status).toBe(200);
    expect(res.body.leads.some((l: { id: number }) => l.id === ctx.leadIds.uae)).toBe(true);
  });

  it("case 9: a lead in another entity returns 404, not 403 (no cross-entity existence disclosure)", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}`);
    expect(res.status).toBe(404);
  });

  it("case 10: a lead in the right entity but owned by someone else returns 403 for a sales user", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    // leadIds.uae is owned by adminUae, not salesUae
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}`);
    expect(res.status).toBe(403);
  });

  it("direct record-ID manipulation: requesting a non-existent lead ID returns 404, same shape as a cross-entity one", async () => {
    const agentIndia = await loginAs(app, emailOf("adminIndia"));
    const crossEntity = await agentIndia.get(`/api/leads/${ctx.leadIds.uae}`);
    const nonExistent = await agentIndia.get(`/api/leads/999999`);
    expect(crossEntity.status).toBe(nonExistent.status);
    expect(crossEntity.body).toEqual(nonExistent.body);
  });
});

describe("5. Quotation isolation", () => {
  it("case 12: /:leadId/changes on a cross-entity lead returns 404", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/quotations/${ctx.leadIds.uae}/changes`).query({ to: 2 });
    expect(res.status).toBe(404);
  });

  it("quotation detail for own-entity lead is reachable", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get(`/api/quotations/${ctx.leadIds.uae}`);
    expect(res.status).toBe(200);
  });
});

describe("6. Document access isolation", () => {
  it("case 14: downloading a document on a cross-entity lead returns 404", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}/documents/${ctx.documentIds.uae}/download`);
    expect(res.status).toBe(404);
  });

  it("downloading the right document in the right entity succeeds", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}/documents/${ctx.documentIds.uae}/download`);
    expect(res.status).toBe(200);
  });
});

describe("7. Module and role enforcement", () => {
  it("sales role is blocked from the admin-only edit-audit export", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    const res = await agent.get("/api/reports/edit-audit");
    expect(res.status).toBe(403);
  });

  it("a user with no entity grants gets 403 'No entity access configured' on an entity-gated route", async () => {
    const agent = await loginAs(app, emailOf("noAccess"));
    const res = await agent.get("/api/dashboard");
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("No entity access configured");
  });
});

describe("8. Permission revocation during an active session (fresh-query verification)", () => {
  it("revoking the only entity grant takes effect on the user's very next request, no session invalidation needed", async () => {
    const agent = await loginAs(app, emailOf("revoked"));
    const before = await agent.get("/api/dashboard");
    expect(before.status).toBe(200);

    await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.revoked } });

    const after = await agent.get("/api/dashboard");
    expect(after.status).toBe(403);
    expect(after.body.error).toBe("No entity access configured");

    // Restore for test-order independence.
    await prisma.userEntityAccess.create({ data: { userId: ctx.userIds.revoked, entityId: ctx.entityIds.uae } });
  });
});

describe("9. P0-002 — inactive entity access protection (Sprint 0.2B)", () => {
  it("denies switching into a just-deactivated entity the user still holds a grant to", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const grantCountBefore = await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminUae } });
    const leadCountBefore = await prisma.lead.count({ where: { entityId: ctx.entityIds.uae } });

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const csrf = await refreshCsrfToken(agent);
      const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      expect(res.status).toBe(403);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }

    // Deactivation must not have deleted the user's grant or the entity's historical records.
    expect(await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminUae } })).toBe(grantCountBefore);
    expect(await prisma.lead.count({ where: { entityId: ctx.entityIds.uae } })).toBe(leadCountBefore);
  });

  it("denies continuing an existing session's entity-scoped operations once that entity becomes inactive mid-session", async () => {
    // superAdmin (not adminUae) deliberately: this case tests the "current entity went inactive
    // but the user still has another active grant" path specifically, which is distinguishable
    // from "zero eligible active entities left" (covered by its own test below) only for a user
    // with more than one grant. Fresh login so the session activeEntityId defaults to UAE.
    const agent = await loginAs(app, emailOf("superAdmin"));
    const before = await agent.get("/api/dashboard");
    expect(before.status).toBe(200);

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const after = await agent.get("/api/dashboard");
      expect(after.status).toBe(403);
      expect(after.body.error).toBe("This entity is no longer active. Select another entity to continue.");
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }

    // The session recovers once the entity is reactivated — no corruption of the grant itself.
    const afterReactivation = await agent.get("/api/dashboard");
    expect(afterReactivation.status).toBe(200);
  });

  it("super_admin does not bypass the inactive-entity restriction: cannot switch into, or continue operating in, a deactivated entity", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrfSwitch = await refreshCsrfToken(agent);
    const toIndia = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrfSwitch).send({ entityId: ctx.entityIds.india });
    expect(toIndia.status).toBe(200);

    await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: false } });
    try {
      // Already operating in India when it goes inactive — next request must be denied.
      const ongoing = await agent.get("/api/dashboard");
      expect(ongoing.status).toBe(403);
      expect(ongoing.body.error).toBe("This entity is no longer active. Select another entity to continue.");

      // A fresh super_admin session must also be refused when explicitly switching into it.
      const freshAgent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(freshAgent);
      const switchAttempt = await freshAgent
        .patch("/api/auth/entity")
        .set("X-CSRF-Token", csrf)
        .send({ entityId: ctx.entityIds.india });
      expect(switchAttempt.status).toBe(403);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: true } });
    }
  });

  it("authorized switching to an active entity still succeeds (regression: the fix does not block legitimate switches)", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.india });
    expect(res.status).toBe(200);
    const dashboard = await agent.get("/api/dashboard");
    expect(dashboard.status).toBe(200);
  });

  it("reactivating an entity restores operational eligibility for users with a valid grant", async () => {
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    const deniedAgent = await loginAs(app, emailOf("adminUae"));
    const denied = await deniedAgent.get("/api/dashboard");
    expect(denied.status).toBe(403);

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    const restoredAgent = await loginAs(app, emailOf("adminUae"));
    const restored = await restoredAgent.get("/api/dashboard");
    expect(restored.status).toBe(200);
  });

  it("default entity selection on login never selects an inactive entity, even when it has the lowest id", async () => {
    // superAdmin is granted both UAE (lower id) and India. Deactivate UAE and confirm a fresh
    // login defaults to India, not UAE, and does not silently fail either.
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const me = await agent.get("/api/auth/me");
      expect(me.status).toBe(200);
      expect(me.body.user.activeEntityId).toBe(ctx.entityIds.india);
      expect(me.body.user.entities.map((e: { id: number }) => e.id)).not.toContain(ctx.entityIds.uae);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }
  });

  it("a user whose only granted entity is deactivated receives a controlled 403, not a crash or a silent fallback to another entity", async () => {
    // salesUae holds exactly one grant (UAE). Deactivating it must leave zero eligible active
    // entities for this user.
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const agent = await loginAs(app, emailOf("salesUae"));
      const res = await agent.get("/api/dashboard");
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("No entity access configured");
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }
  });

  it("a denied switch attempt into an inactive entity makes no unauthorized business-data change", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const leadCountBefore = await prisma.lead.count();
    const quotationCountBefore = await prisma.quotation.count();

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const csrf = await refreshCsrfToken(agent);
      const res = await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      expect(res.status).toBe(403);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }

    expect(await prisma.lead.count()).toBe(leadCountBefore);
    expect(await prisma.quotation.count()).toBe(quotationCountBefore);
  });
});

describe("10. P0-003 — administrator removal protection (Sprint 0.2C)", () => {
  async function activeAdminCount() {
    return prisma.user.count({ where: { role: "admin", active: true } });
  }
  async function activeSuperAdminCount() {
    return prisma.user.count({ where: { role: "super_admin", active: true } });
  }
  async function setActive(id: number, active: boolean) {
    await prisma.user.update({ where: { id }, data: { active } });
  }
  function reassignTargetFor(id: number): number | undefined {
    // adminUae/adminIndia each own one fixture open lead; deactivating them requires reassigning
    // it first (a pre-existing, unrelated rule — the reassignment target must itself be an active
    // admin/sales user with access to the lead's entity; super_admin does not qualify).
    if (id === ctx.userIds.adminUae) return ctx.userIds.salesUae;
    if (id === ctx.userIds.adminIndia) return ctx.userIds.salesIndia;
    return undefined;
  }
  /** Fires the deactivation using an already-fetched CSRF token — required for true concurrent
   * dispatch: refreshing the token per-call on a shared agent is itself a race (the two GETs to
   * reseed testron.csrf can interleave), which would mask the real admin-tier race under test. */
  function patchActiveWithToken(agent: request.Agent, id: number, csrf: string) {
    const reassignLeadsTo = reassignTargetFor(id);
    return agent
      .patch(`/api/users/${id}/active`)
      .set("X-CSRF-Token", csrf)
      .send(reassignLeadsTo ? { reassignLeadsTo } : {});
  }
  async function patchActive(agent: request.Agent, id: number) {
    const csrf = await refreshCsrfToken(agent);
    return patchActiveWithToken(agent, id, csrf);
  }
  /** Restores a user fully back to an active admin, including module grants — a plain
   * role/active raw update alone would leave a demoted-then-restored user with the wrong
   * (sales-tier) module grants, since the real PATCH /:id route syncs those on role change. */
  async function restoreAdmin(id: number) {
    await prisma.user.update({ where: { id }, data: { role: "admin", active: true } });
    await syncModuleGrantsForRole(id, "admin");
    if (id === ctx.userIds.adminUae) {
      await grantModules(id, ["quotation_sheets"]);
    }
  }
  function patchUserWithToken(agent: request.Agent, id: number, data: Record<string, unknown>, csrf: string) {
    return agent.patch(`/api/users/${id}`).set("X-CSRF-Token", csrf).send(data);
  }
  async function patchUser(agent: request.Agent, id: number, data: Record<string, unknown>) {
    const csrf = await refreshCsrfToken(agent);
    return patchUserWithToken(agent, id, data, csrf);
  }
  /** A successful deactivation of adminUae/adminIndia reassigns their fixture lead as a
   * side effect (Sprint 0.2C.1 regression: must not happen for a *rejected* deactivation, but
   * does legitimately happen for whichever concurrent/sequential attempt succeeds) — restore
   * both back to their original owner so later tests see the fixture's original state. */
  async function restoreFixtureLeadOwners() {
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: ctx.userIds.adminUae } });
    await prisma.lead.update({ where: { id: ctx.leadIds.india }, data: { ownerId: ctx.userIds.adminIndia } });
  }

  it("concurrent requests deactivating the last two active admins cannot both succeed (the P0-003 race)", async () => {
    // Fixture has 3 active admins (adminUae, adminIndia, raceAdmin). Pin the pool to exactly 2
    // active admins for this test, then fire two concurrent deactivations at both of them from
    // the same super_admin actor — the exact TOCTOU shape the risk register documented.
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);

      const [resA, resB] = await Promise.all([
        patchActiveWithToken(actor, ctx.userIds.adminUae, csrf),
        patchActiveWithToken(actor, ctx.userIds.adminIndia, csrf),
      ]);

      const statuses = [resA.status, resB.status].sort();
      // Exactly one request may succeed; the invariant-violating one must be rejected, whichever
      // request the race happens to let through first.
      expect(statuses).toEqual([200, 400]);
      expect(await activeAdminCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("concurrent requests demoting the last two active admins to a non-admin role cannot both succeed (the P0-003 race, role-demotion variant)", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);
      const uae = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
      const india = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });

      const [resA, resB] = await Promise.all([
        patchUserWithToken(actor, ctx.userIds.adminUae, { name: uae.name, email: uae.email, role: "sales", active: true }, csrf),
        patchUserWithToken(actor, ctx.userIds.adminIndia, { name: india.name, email: india.email, role: "sales", active: true }, csrf),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([200, 400]);
      expect(await activeAdminCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await restoreAdmin(ctx.userIds.adminUae);
      await restoreAdmin(ctx.userIds.adminIndia);
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("a mixed concurrent pair — one deactivation, one demotion — targeting the last two active admins cannot both succeed (the P0-003 race, mixed variant)", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);
      const india = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });

      const [resA, resB] = await Promise.all([
        patchActiveWithToken(actor, ctx.userIds.adminUae, csrf),
        patchUserWithToken(actor, ctx.userIds.adminIndia, { name: india.name, email: india.email, role: "sales", active: true }, csrf),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([200, 400]);
      expect(await activeAdminCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await restoreAdmin(ctx.userIds.adminUae);
      await restoreAdmin(ctx.userIds.adminIndia);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("sequential two-actor removal: the second of two individually-issued deactivations is blocked once only one active admin remains", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));

      const first = await patchActive(actor, ctx.userIds.adminUae);
      expect(first.status).toBe(200);
      expect(await activeAdminCount()).toBe(1);

      const second = await patchActive(actor, ctx.userIds.adminIndia);
      expect(second.status).toBe(400);
      expect(second.body.error).toBe("Cannot remove the last active admin.");
      expect(await activeAdminCount()).toBe(1);
    } finally {
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("denies demoting the last active admin to a non-admin role", async () => {
    await setActive(ctx.userIds.adminIndia, false);
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(1);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });

      const res = await patchUser(actor, ctx.userIds.adminUae, {
        name: target.name,
        email: target.email,
        role: "sales",
        active: true,
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Cannot remove the last active admin.");
      const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
      expect(after.role).toBe("admin");
    } finally {
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("concurrent requests deactivating both remaining active super_admins cannot both succeed (the P0-003 race, super_admin tier)", async () => {
    // Because self-action and admin-cannot-manage-super_admin are separate, pre-existing guards,
    // the only way to reach the "last active super_admin" boundary through the HTTP API at all is
    // for the two currently-active super_admins to act on *each other* — sequentially this is
    // always safe (deactivating one leaves the other, who then cannot touch themselves), so this
    // is specifically a concurrency reproduction: two mutual, concurrent deactivations.
    expect(await activeSuperAdminCount()).toBe(2);
    const agentA = await loginAs(app, emailOf("superAdmin"));
    const agentB = await loginAs(app, emailOf("secondSuperAdmin"));

    try {
      const csrfA = await refreshCsrfToken(agentA);
      const csrfB = await refreshCsrfToken(agentB);
      const [resA, resB] = await Promise.all([
        patchActiveWithToken(agentA, ctx.userIds.secondSuperAdmin, csrfA),
        patchActiveWithToken(agentB, ctx.userIds.superAdmin, csrfB),
      ]);

      const succeeded = [resA.status, resB.status].filter((s) => s === 200);
      const rejected = [resA.status, resB.status].filter((s) => s !== 200);
      // Exactly one request may succeed; the other must be rejected (its exact status can vary —
      // 400 for the invariant guard, or 401/403 if the race also invalidated that actor's own
      // session mid-flight) — the authoritative check is the resulting database state below.
      expect(succeeded.length).toBe(1);
      expect(rejected.length).toBe(1);
      expect(await activeSuperAdminCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await setActive(ctx.userIds.superAdmin, true);
      await setActive(ctx.userIds.secondSuperAdmin, true);
    }
  });

  it("user deletion is not a supported operation — no DELETE route exists for users, so it cannot bypass admin-removal protection", async () => {
    const actor = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(actor);
    const res = await actor.delete(`/api/users/${ctx.userIds.adminUae}`).set("X-CSRF-Token", csrf);
    expect([404, 405]).toContain(res.status);
    expect(await prisma.user.findUnique({ where: { id: ctx.userIds.adminUae } })).not.toBeNull();
  });

  it("legitimate admin removal still succeeds while other active admins remain (regression)", async () => {
    expect(await activeAdminCount()).toBe(3);
    const actor = await loginAs(app, emailOf("superAdmin"));
    const res = await patchActive(actor, ctx.userIds.raceAdmin);
    try {
      expect(res.status).toBe(200);
      expect(await activeAdminCount()).toBe(2);
    } finally {
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("an admin-role actor still cannot touch a super_admin account at all, regardless of headcount (pre-existing, unrelated guard preserved)", async () => {
    const actor = await loginAs(app, emailOf("adminUae"));
    const res = await patchActive(actor, ctx.userIds.secondSuperAdmin);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("Forbidden");
    expect(await activeSuperAdminCount()).toBe(2);
  });

  it("a blocked administrative-removal attempt leaves the target's role, active flag and grants unchanged", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    await setActive(ctx.userIds.adminUae, false);
    try {
      expect(await activeAdminCount()).toBe(1);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const grantsBefore = await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminIndia } });

      const blocked = await patchActive(actor, ctx.userIds.adminIndia);
      expect(blocked.status).toBe(400);

      const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
      expect(after.active).toBe(true);
      expect(after.role).toBe("admin");
      expect(await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminIndia } })).toBe(grantsBefore);
    } finally {
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("session invalidation still occurs after a legitimate (non-blocked) admin deactivation", async () => {
    const victimSession = await loginAs(app, emailOf("raceAdmin"));
    const beforeDeactivation = await victimSession.get("/api/auth/me");
    expect(beforeDeactivation.status).toBe(200);

    const actor = await loginAs(app, emailOf("superAdmin"));
    const res = await patchActive(actor, ctx.userIds.raceAdmin);
    try {
      expect(res.status).toBe(200);
      const afterDeactivation = await victimSession.get("/api/auth/me");
      expect(afterDeactivation.status).toBe(401);
    } finally {
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  // --- Sprint 0.2C.1 — Administrative Transaction Integrity ---
  // adminUae owns ctx.leadIds.uae and adminIndia owns ctx.leadIds.india (fixture open leads), so
  // the same concurrent-deactivation race used above to reproduce P0-003 also exercises the
  // lead-reassignment step each deactivation performs. These cases check what happens to that
  // lead ownership specifically for whichever request the atomic admin-tier guard *rejects*.

  it("REPRODUCTION: a deactivation rejected by the atomic admin-tier guard must not leave its lead reassigned", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    const originalUaeOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId;
    const originalIndiaOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } })).ownerId;
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);

      const [resA, resB] = await Promise.all([
        patchActiveWithToken(actor, ctx.userIds.adminUae, csrf),
        patchActiveWithToken(actor, ctx.userIds.adminIndia, csrf),
      ]);

      const statuses = [resA.status, resB.status].sort();
      expect(statuses).toEqual([200, 400]);

      const rejectedIsUae = resA.status === 400;
      const rejectedLeadId = rejectedIsUae ? ctx.leadIds.uae : ctx.leadIds.india;
      const rejectedOriginalOwner = rejectedIsUae ? originalUaeOwner : originalIndiaOwner;
      const acceptedLeadId = rejectedIsUae ? ctx.leadIds.india : ctx.leadIds.uae;

      const rejectedLead = await prisma.lead.findUniqueOrThrow({ where: { id: rejectedLeadId } });
      // The core assertion: the deactivation that the atomic guard rejected (400) must not have
      // had its lead reassigned — reassignment and the admin-tier change must succeed or fail together.
      expect(rejectedLead.ownerId).toBe(rejectedOriginalOwner);

      const acceptedLead = await prisma.lead.findUniqueOrThrow({ where: { id: acceptedLeadId } });
      // The accepted (200) deactivation's lead reassignment must still have gone through as normal.
      expect(acceptedLead.ownerId).not.toBe(rejectedIsUae ? originalIndiaOwner : originalUaeOwner);
    } finally {
      // Restore lead ownership regardless of which side effects landed, then restore admin state.
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalUaeOwner } });
      await prisma.lead.update({ where: { id: ctx.leadIds.india }, data: { ownerId: originalIndiaOwner } });
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("a legitimate (non-raced) deactivation still reassigns its open leads to the chosen new owner", async () => {
    const originalOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId;
    try {
      const actor = await loginAs(app, emailOf("superAdmin"));
      const res = await patchActive(actor, ctx.userIds.adminUae);
      expect(res.status).toBe(200);
      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
      expect(lead.ownerId).toBe(ctx.userIds.salesUae);
      expect(await activeAdminCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalOwner } });
      await setActive(ctx.userIds.adminUae, true);
    }
  });

  it("REPRODUCTION-STYLE SAFETY CHECK: an unexpected reassignment failure (invalid new owner) rolls back the already-applied admin-tier change too — no partial write", async () => {
    // salesIndia has no UAE entity access, so reassigning adminUae's UAE lead to them fails
    // findOwnerCandidate's validation. This is a genuine mid-transaction failure, not a pre-check:
    // at the point this request is issued, adminUae is not the last active admin, so the atomic
    // applyAdminTierChange UPDATE *does* apply (and would otherwise commit) before reassignOpenLeads
    // throws — exercising the transaction's rollback of an already-applied write, using a safe,
    // ordinary application-level failure mode (no production-only test hook).
    expect(await activeAdminCount()).toBeGreaterThanOrEqual(2);
    const originalOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId;
    const activityCountBefore = await prisma.activity.count({ where: { leadId: ctx.leadIds.uae } });
    try {
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);
      const res = await actor
        .patch(`/api/users/${ctx.userIds.adminUae}/active`)
        .set("X-CSRF-Token", csrf)
        .send({ reassignLeadsTo: ctx.userIds.salesIndia });
      expect(res.status).toBe(400);

      // The admin-tier change must be rolled back, not left half-applied.
      const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
      expect(target.active).toBe(true);

      // Lead ownership must be rolled back too.
      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
      expect(lead.ownerId).toBe(originalOwner);

      // No orphaned Activity record from a partially-committed reassignment.
      const activityCountAfter = await prisma.activity.count({ where: { leadId: ctx.leadIds.uae } });
      expect(activityCountAfter).toBe(activityCountBefore);
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { active: true } });
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalOwner } });
    }
  });
});

describe("11. P0-004 — quotation-sheets preview authorization (Sprint 0.2D)", () => {
  async function grantQuotationSheets(userId: number) {
    await prisma.userModuleGrant.upsert({
      where: { userId_module: { userId, module: "quotation_sheets" } },
      create: { userId, module: "quotation_sheets" },
      update: {},
    });
  }
  async function revokeQuotationSheets(userId: number) {
    await prisma.userModuleGrant
      .delete({ where: { userId_module: { userId, module: "quotation_sheets" } } })
      .catch(() => {});
  }

  it("UAE-only user (with quotation_sheets) requesting UAE preview succeeds", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "uae" });
    expect(res.status).toBe(200);
  });

  it("UAE-only user requesting India preview is denied (confirms the P0-004 fix)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("Forbidden");
    // The denial response must not leak India's branding/bank-detail reference content.
    expect(JSON.stringify(res.body)).not.toContain("Testron Engineering (India)");
  });

  it("India-only user (with quotation_sheets) requesting India preview succeeds", async () => {
    await grantQuotationSheets(ctx.userIds.adminIndia);
    try {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
      expect(res.status).toBe(200);
    } finally {
      await revokeQuotationSheets(ctx.userIds.adminIndia);
    }
  });

  it("India-only user requesting UAE preview is denied", async () => {
    await grantQuotationSheets(ctx.userIds.adminIndia);
    try {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "uae" });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("Forbidden");
    } finally {
      await revokeQuotationSheets(ctx.userIds.adminIndia);
    }
  });

  it("a user with both entity grants (super_admin) can preview either entity", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const uaeRes = await agent.get("/api/quotation-sheets/preview").query({ entity: "uae" });
    const indiaRes = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
    expect(uaeRes.status).toBe(200);
    expect(indiaRes.status).toBe(200);
  });

  it("super_admin does not bypass the entity-grant check beyond the grants it actually holds — confirmed by the same grant table, no special-case code path", async () => {
    // super_admin is granted every entity at creation (grantAllEntityAccess), so this is a
    // regression guard for that assumption, not a new bypass: if grantAllEntityAccess ever
    // stopped running for a super_admin, this route would correctly deny them too.
    const grantCount = await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.superAdmin } });
    expect(grantCount).toBe(2);
  });

  it("a user without the quotation_sheets module permission is denied regardless of entity grants", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "uae" });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("Forbidden");
  });

  it("a grant-holder is denied when the requested entity has been deactivated — no silent fallback", async () => {
    await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: false } });
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("This entity is not currently active.");
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: true } });
    }
  });

  it("a revoked entity grant is denied even though the quotation_sheets module grant remains", async () => {
    await prisma.userEntityAccess
      .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } } })
      .catch(() => {});
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "uae" });
      expect(res.status).toBe(403);
      expect(res.body.error).toBe("Forbidden");
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
        create: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae },
        update: {},
      });
    }
  });

  it("an invalid entity code is rejected with the existing 400 field-error format, unchanged", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "germany" });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe("entity");
  });

  it("an unauthenticated request is rejected", async () => {
    const res = await request(app).get("/api/quotation-sheets/preview").query({ entity: "uae" });
    expect(res.status).toBe(401);
  });

  it("a denied preview request makes no unauthorized business-data change", async () => {
    const leadCountBefore = await prisma.lead.count();
    const quotationCountBefore = await prisma.quotation.count();
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
    expect(res.status).toBe(403);
    expect(await prisma.lead.count()).toBe(leadCountBefore);
    expect(await prisma.quotation.count()).toBe(quotationCountBefore);
  });
});

describe("12. P0-R01 — shared activeEntityId across multiple browser tabs", () => {
  it("switching entity in one agent (tab) changes it for a second agent sharing the same session cookie", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    const sidCookie = (tabA as unknown as { jar: { getCookie: (name: string, info: unknown) => { name: string; value: string } | null } })
      .jar.getCookie("testron.sid", CookieAccessInfo.All);
    expect(sidCookie).not.toBeNull();

    const csrfA = await refreshCsrfToken(tabA);
    const switchRes = await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfA).send({ entityId: ctx.entityIds.india });
    expect(switchRes.status).toBe(200);

    // Simulate "tab B": a fresh request carrying only the raw session cookie, as a second
    // browser tab sharing the same cookie store with the first tab would.
    const meFromTabB = await request(app).get("/api/auth/me").set("Cookie", `${sidCookie!.name}=${sidCookie!.value}`);
    if (meFromTabB.status !== 200) {
      throw new Error(`tabB /api/auth/me failed: ${meFromTabB.status} ${JSON.stringify(meFromTabB.body)}`);
    }
    expect(meFromTabB.body.user.activeEntityId).toBe(ctx.entityIds.india);
    // Documents the actual current behaviour (REQ-ENT-06) — not reclassified as a confirmed defect.
  });
});

describe("12b. Sprint 0.2E.1 — P0-R01/revoked-grant runtime investigation (no application-source change)", () => {
  function leadPayload(country: string, overrides: Record<string, unknown> = {}) {
    return {
      customerName: "Investigation Contact",
      companyName: "Investigation Co",
      companyAddress: "1 Investigation Street",
      city: "Investigation City",
      state: "Investigation State",
      country,
      contactPerson: "Investigation Contact",
      email: `investigation-${Date.now()}-${Math.random().toString(36).slice(2)}@security-test.invalid`,
      phone: "+000000000",
      ...overrides,
    };
  }

  it("SCENARIO A/B — a lead-create request prepared for one entity, submitted after the shared session switched to the other, is rejected (country/entity mismatch) rather than silently created under either entity", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    // Tab A starts on UAE (the default fallback), matching the lead it is about to prepare.
    const meBefore = await tabA.get("/api/auth/me");
    expect(meBefore.body.user.activeEntityId).toBe(ctx.entityIds.uae);

    // Tab B (shared session) switches to India.
    const csrfSwitch = await refreshCsrfToken(tabA);
    const switchRes = await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfSwitch).send({ entityId: ctx.entityIds.india });
    expect(switchRes.status).toBe(200);

    // Tab A now submits the UAE-country lead it had prepared before the switch. The shared
    // session's activeEntityId is now India, so the UAE-country payload must be rejected, not
    // silently created under India (which would corrupt country/entity association) nor under
    // UAE (which would bypass the now-current session entity).
    const csrfCreate = await refreshCsrfToken(tabA);
    const createRes = await tabA
      .post("/api/leads")
      .set("X-CSRF-Token", csrfCreate)
      .send(leadPayload("united arab emirates", { ownerId: ctx.userIds.salesIndia }));
    expect(createRes.status).toBe(400);
    expect(createRes.body.field).toBe("country");

    // Confirm no lead was actually persisted from this rejected request.
    const leadCount = await prisma.lead.count({ where: { companyName: "Investigation Co" } });
    expect(leadCount).toBe(0);

    // Switch back for subsequent tests sharing this persona's session.
    const csrfRestore = await refreshCsrfToken(tabA);
    await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfRestore).send({ entityId: ctx.entityIds.uae });
  });

  it("SCENARIO C — updating an existing UAE lead after the shared session switched to India is rejected (404), not silently applied under the stale UAE context", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    const original = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });

    const csrfSwitch = await refreshCsrfToken(tabA);
    const switchRes = await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfSwitch).send({ entityId: ctx.entityIds.india });
    expect(switchRes.status).toBe(200);

    const csrfUpdate = await refreshCsrfToken(tabA);
    const updateRes = await tabA
      .patch(`/api/leads/${ctx.leadIds.uae}`)
      .set("X-CSRF-Token", csrfUpdate)
      .send(leadPayload("united arab emirates", { notes: "Attempted update after entity switch" }));
    // loadAccessibleLead scopes by the *current* request's activeEntityId (India), so the UAE
    // lead is not found for this request — the record-level check, not the session itself,
    // is what prevents the stale-context update from landing.
    expect(updateRes.status).toBe(404);

    const afterAttempt = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    expect(afterAttempt.notes).toBe(original.notes);
    expect(afterAttempt.entityId).toBe(original.entityId);

    const csrfRestore = await refreshCsrfToken(tabA);
    await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfRestore).send({ entityId: ctx.entityIds.uae });
  });

  it("SPRINT 0.2E.2: REVOKED-GRANT REJECTION — a user whose currently-selected entity grant is revoked is rejected explicitly, not silently switched to another granted entity", async () => {
    // adminUae is single-granted (UAE only) in the base fixture; temporarily grant India too so
    // there is a second entity that must NOT be silently substituted after UAE is revoked.
    const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } });
    await prisma.userEntityAccess.upsert({
      where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } },
      create: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id },
      update: {},
    });
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      const meBefore = await agent.get("/api/auth/me");
      expect(meBefore.body.user.activeEntityId).toBe(ctx.entityIds.uae);

      // Revoke the UAE grant directly (simulating an admin revoking it via the Permissions
      // screen) while the session's activeEntityId still points at UAE.
      await prisma.userEntityAccess.delete({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
      });

      // Sprint 0.2E.2: the next entity-gated request is rejected explicitly — requireEntity.ts's
      // revoked-grant branch no longer silently substitutes another granted entity.
      const res = await agent.get("/api/leads/owners");
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/revoked/i);

      // Sprint 0.2E.2A: GET /api/auth/me must not display India (or any other entity) as if it
      // were already selected — toSessionUser() now returns activeEntityId: undefined when the
      // session's prior explicit selection is no longer available, rather than falling back to
      // the first remaining granted entity. The still-available entity (India) remains listed in
      // `entities` so the user can explicitly pick it.
      const meAfter = await agent.get("/api/auth/me");
      expect(meAfter.status).toBe(200);
      expect(meAfter.body.user.activeEntityId).toBeUndefined();
      expect(meAfter.body.user.entities.map((e: { id: number }) => e.id)).toEqual([indiaEntity.id]);

      // The session cookie's own stored activeEntityId was NOT overwritten by requireEntity (the
      // actual fix under test): the next entity-gated request below still sees the revoked UAE
      // selection and rejects it, rather than having been silently migrated to India.
      const again = await agent.get("/api/leads/owners");
      expect(again.status).toBe(403);
      expect(again.body.error).toMatch(/revoked/i);
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
        create: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae },
        update: {},
      });
      await prisma.userEntityAccess
        .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } } })
        .catch(() => {});
    }
  });

  it("SPRINT 0.2E.2: REVOKED-GRANT REJECTION (write path) — a create request is rejected, not silently redirected to another entity", async () => {
    const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } });
    await prisma.userEntityAccess.upsert({
      where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } },
      create: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id },
      update: {},
    });
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      await prisma.userEntityAccess.delete({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
      });

      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .post("/api/leads")
        .set("X-CSRF-Token", csrf)
        .send(leadPayload("india", { companyName: "Investigation Co Fallback", ownerId: ctx.userIds.salesIndia }));
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/revoked/i);

      const created = await prisma.lead.findFirst({ where: { companyName: "Investigation Co Fallback" } });
      expect(created).toBeNull();
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
        create: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae },
        update: {},
      });
      await prisma.userEntityAccess
        .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } } })
        .catch(() => {});
    }
  });

  it("SPRINT 0.2E.2 REGRESSION: an explicit entity switch to a still-granted entity still succeeds normally after a revoked grant elsewhere", async () => {
    const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } });
    await prisma.userEntityAccess.upsert({
      where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } },
      create: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id },
      update: {},
    });
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      await prisma.userEntityAccess.delete({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
      });

      // The explicit switch endpoint must still work normally for a still-granted entity.
      const csrf = await refreshCsrfToken(agent);
      const switchRes = await agent
        .patch("/api/auth/entity")
        .set("X-CSRF-Token", csrf)
        .send({ entityId: indiaEntity.id });
      expect(switchRes.status).toBe(200);

      const me = await agent.get("/api/auth/me");
      expect(me.status).toBe(200);
      expect(me.body.user.activeEntityId).toBe(indiaEntity.id);
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
        create: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae },
        update: {},
      });
      await prisma.userEntityAccess
        .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } } })
        .catch(() => {});
    }
  });

  it("SPRINT 0.2E.2 REGRESSION: deactivated-entity rejection (not revoked) is unchanged", async () => {
    // adminUae needs a second granted, active entity so deactivating UAE exercises requireEntity's
    // "session entity still granted but deactivated" branch, not the separate "no active grants
    // at all" branch (which returns a different message and is a different, unaffected code path).
    const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } });
    await prisma.userEntityAccess.upsert({
      where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } },
      create: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id },
      update: {},
    });
    const agent = await loginAs(app, emailOf("adminUae"));
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const res = await agent.get("/api/leads/owners");
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/no longer active/i);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
      await prisma.userEntityAccess
        .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } } })
        .catch(() => {});
    }
  });

  it("SPRINT 0.2E.2 REGRESSION: normal initial entity selection after login is unchanged (silent, not an error)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.activeEntityId).toBe(ctx.entityIds.uae);
  });

  it("SPRINT 0.2E.2A: explicit re-selection after a revoked grant clears the 'no entity selected' display and resumes normal operation", async () => {
    const indiaEntity = await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } });
    await prisma.userEntityAccess.upsert({
      where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } },
      create: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id },
      update: {},
    });
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      await prisma.userEntityAccess.delete({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
      });

      // Confirm the "no entity currently selected" display state first.
      const meBefore = await agent.get("/api/auth/me");
      expect(meBefore.body.user.activeEntityId).toBeUndefined();

      // User explicitly selects the still-available entity (India) — the only normal path
      // forward, matching the approved business requirement.
      const csrf = await refreshCsrfToken(agent);
      const switchRes = await agent
        .patch("/api/auth/entity")
        .set("X-CSRF-Token", csrf)
        .send({ entityId: indiaEntity.id });
      expect(switchRes.status).toBe(200);

      // Display now correctly shows India as selected, and normal business operations resume.
      const meAfter = await agent.get("/api/auth/me");
      expect(meAfter.body.user.activeEntityId).toBe(indiaEntity.id);

      const leadsRes = await agent.get("/api/leads/owners");
      expect(leadsRes.status).toBe(200);
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae } },
        create: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.uae },
        update: {},
      });
      await prisma.userEntityAccess
        .delete({ where: { userId_entityId: { userId: ctx.userIds.adminUae, entityId: indiaEntity.id } } })
        .catch(() => {});
    }
  });

  it("SPRINT 0.2E.2A REGRESSION: a user with zero active entity grants still gets no activeEntityId/entities fields (unchanged 'no entity available' behaviour)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      const me = await agent.get("/api/auth/me");
      expect(me.status).toBe(200);
      expect(me.body.user.activeEntityId).toBeUndefined();
      expect(me.body.user.entities ?? []).toEqual([]);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }
  });
});

describe("13. Reports and exports entity/role scoping", () => {
  it("sales role has no 'reports' module grant by default and is blocked from /api/reports entirely", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    const res = await agent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31" });
    expect(res.status).toBe(403);
  });

  it("admin can read the report summary for their own active entity", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31" });
    expect(res.status).toBe(200);
  });

  it("CSV export of a report tab is entity-scoped (no cross-entity rows)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent
      .get("/api/reports/export/pipeline")
      .query({ createdFrom: "2026-01-01", createdTo: "2026-12-31" });
    expect(res.status).toBe(200);
    expect(res.text).not.toContain("Delta Fixtures Pvt Ltd");
  });
});

describe("14. Concurrent requests / stale entity context (best-effort)", () => {
  it("two concurrent requests from the same session do not cross-contaminate each other's active-entity result", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });

    const [a, b] = await Promise.all([agent.get("/api/dashboard"), agent.get("/api/dashboard")]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
  });
});

describe("15. Sprint 0.2E.3 — simultaneous operation consistency (deterministic, sequential reproduction only)", () => {
  // These tests are deterministic/sequential, not a demonstration of a genuine simultaneous
  // request race: state is changed via a direct Prisma write, then the already-separate check
  // or request is issued. This proves the re-validation logic itself is correct. It does NOT
  // prove what happens under real concurrent request timing within a single HTTP request's own
  // processing window — that would require either a disallowed synthetic delay or a real
  // multi-client load test, neither of which this suite attempts. See the Sprint 0.2E.3 report
  // for this distinction and the resulting limitation.

  it("assertActorStillAuthorized passes for an active user holding an allowed role", async () => {
    const result = await assertActorStillAuthorized(prisma, ctx.userIds.adminUae, ["admin", "super_admin"]);
    expect(result.id).toBe(ctx.userIds.adminUae);
    expect(result.role).toBe("admin");
  });

  it("assertActorStillAuthorized rejects a user whose role no longer satisfies the required set", async () => {
    await expect(
      assertActorStillAuthorized(prisma, ctx.userIds.salesUae, ["admin", "super_admin"]),
    ).rejects.toBeInstanceOf(StaleActorAuthorizationError);
  });

  it("assertActorStillAuthorized rejects a user who has since been deactivated", async () => {
    await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { active: false } });
    try {
      await expect(
        assertActorStillAuthorized(prisma, ctx.userIds.adminUae, ["admin", "super_admin"]),
      ).rejects.toBeInstanceOf(StaleActorAuthorizationError);
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { active: true } });
    }
  });

  it("assertActorStillAuthorized rejects a nonexistent user id", async () => {
    await expect(assertActorStillAuthorized(prisma, 999999, ["admin", "super_admin"])).rejects.toBeInstanceOf(
      StaleActorAuthorizationError,
    );
  });

  it("USER ADMINISTRATION regression: PATCH /:id/active still succeeds normally when the actor's authorization is unchanged throughout", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .patch(`/api/users/${ctx.userIds.salesUae}/active`)
      .set("X-CSRF-Token", csrf)
      .send({});
    expect(res.status).toBe(200);
    // restore
    const csrf2 = await refreshCsrfToken(agent);
    await agent.patch(`/api/users/${ctx.userIds.salesUae}/active`).set("X-CSRF-Token", csrf2).send({});
  });

  it("SPRINT 0.2E.3A: PATCH /:id (role/tier change) rolls back the role/active change when the deactivation's required reassignment fails — no partial update", async () => {
    // Closes the partial-update gap found in the Sprint 0.2E.3 closure review: before this fix,
    // applyAdminTierChange committed immediately and reassignOpenLeads ran afterward,
    // un-transacted, so a reassignment failure left the role/active change applied with the
    // open leads un-reassigned. Mirrors the existing /:id/active rollback test above.
    const activeAdmins = await prisma.user.count({ where: { role: "admin", active: true } });
    expect(activeAdmins).toBeGreaterThanOrEqual(2);
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
    const originalOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId;
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .patch(`/api/users/${ctx.userIds.adminUae}`)
        .set("X-CSRF-Token", csrf)
        .send({
          name: target.name,
          email: target.email,
          role: target.role,
          active: false,
          // salesIndia has no UAE entity access, so reassigning this UAE lead to them fails
          // findOwnerCandidate's validation inside reassignOpenLeads — a genuine mid-transaction
          // failure, not a pre-check.
          reassignLeadsTo: ctx.userIds.salesIndia,
        });
      expect(res.status).toBe(400);

      const reread = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
      expect(reread.active).toBe(true);

      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
      expect(lead.ownerId).toBe(originalOwner);
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { active: true } });
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalOwner } });
    }
  });

  it("SPRINT 0.2E.3A: PATCH /:id successful complete update changes role, module grants and profile fields together", async () => {
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .patch(`/api/users/${ctx.userIds.raceAdmin}`)
        .set("X-CSRF-Token", csrf)
        .send({ name: "T-RACE-ADMIN (sales)", email: target.email, role: "sales", active: true });
      expect(res.status).toBe(200);

      const reread = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
      expect(reread.role).toBe("sales");
      expect(reread.name).toBe("T-RACE-ADMIN (sales)");
    } finally {
      await prisma.user.update({
        where: { id: ctx.userIds.raceAdmin },
        data: { role: "admin", name: target.name },
      });
      await syncModuleGrantsForRole(ctx.userIds.raceAdmin, "admin");
    }
  });

  it("SPRINT 0.2E.3A: PATCH /:id failed update (duplicate email) leaves the original user record unchanged", async () => {
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    const otherEmail = (await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } })).email;

    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .patch(`/api/users/${ctx.userIds.raceAdmin}`)
      .set("X-CSRF-Token", csrf)
      .send({ name: "Should not apply", email: otherEmail, role: "sales", active: true });
    expect(res.status).toBe(400);

    const reread = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    expect(reread.name).toBe(target.name);
    expect(reread.role).toBe(target.role);
    expect(reread.email).toBe(target.email);
  });

  it("SPRINT 0.2E.3A: PATCH /:id role change keeps module grants consistent with the new role (promotion and demotion)", async () => {
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .patch(`/api/users/${ctx.userIds.raceAdmin}`)
        .set("X-CSRF-Token", csrf)
        .send({ name: target.name, email: target.email, role: "super_admin", active: true });
      expect(res.status).toBe(200);

      const modules = await prisma.userModuleGrant.findMany({ where: { userId: ctx.userIds.raceAdmin } });
      expect(modules).toHaveLength(0); // super_admin implicitly has all modules, no explicit grant rows

      const csrf2 = await refreshCsrfToken(agent);
      const demote = await agent
        .patch(`/api/users/${ctx.userIds.raceAdmin}`)
        .set("X-CSRF-Token", csrf2)
        .send({ name: target.name, email: target.email, role: "admin", active: true });
      expect(demote.status).toBe(200);

      const adminModules = (
        await prisma.userModuleGrant.findMany({ where: { userId: ctx.userIds.raceAdmin }, select: { module: true } })
      ).map((row) => row.module);
      expect(adminModules).toEqual(expect.arrayContaining(["dashboard", "leads", "reminders"]));
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.raceAdmin }, data: { role: "admin" } });
      await syncModuleGrantsForRole(ctx.userIds.raceAdmin, "admin");
      await prisma.userEntityAccess.deleteMany({
        where: { userId: ctx.userIds.raceAdmin, entityId: ctx.entityIds.india },
      });
    }
  });

  it("SPRINT 0.2E.3A: PATCH /:id promotion to super_admin keeps entity access consistent with the new role", async () => {
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    const beforeAccess = await prisma.userEntityAccess.findMany({ where: { userId: ctx.userIds.raceAdmin } });
    expect(beforeAccess.map((row) => row.entityId)).not.toContain(ctx.entityIds.india);
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .patch(`/api/users/${ctx.userIds.raceAdmin}`)
        .set("X-CSRF-Token", csrf)
        .send({ name: target.name, email: target.email, role: "super_admin", active: true });
      expect(res.status).toBe(200);

      const afterAccess = await prisma.userEntityAccess.findMany({ where: { userId: ctx.userIds.raceAdmin } });
      expect(afterAccess.map((row) => row.entityId)).toEqual(
        expect.arrayContaining([ctx.entityIds.uae, ctx.entityIds.india]),
      );
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.raceAdmin }, data: { role: "admin" } });
      await syncModuleGrantsForRole(ctx.userIds.raceAdmin, "admin");
      await prisma.userEntityAccess.deleteMany({
        where: { userId: ctx.userIds.raceAdmin, entityId: ctx.entityIds.india },
      });
    }
  });

  it("SPRINT 0.2E.3A: a failure in a later database operation rolls back the role change and module sync already performed in the same transaction (deterministic, direct transaction composition — not an HTTP route test)", async () => {
    // Verifies the general property the route now depends on: Prisma's $transaction rolls back
    // every write issued through its tx client, including applyAdminTierChange and
    // syncModuleGrantsForRole, when a later statement in the same callback throws — exercised
    // directly against the production helpers in the same order PATCH /:id composes them,
    // with a final step (updating a nonexistent user id) forced to fail deterministically.
    const before = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    const beforeModules = (
      await prisma.userModuleGrant.findMany({ where: { userId: ctx.userIds.raceAdmin }, select: { module: true } })
    ).map((row) => row.module);

    await expect(
      prisma.$transaction(async (tx) => {
        const applied = await applyAdminTierChange(ctx.userIds.raceAdmin, "sales", true, tx);
        expect(applied).toBe(true);
        await syncModuleGrantsForRole(ctx.userIds.raceAdmin, "sales", tx);
        // Forced final-step failure: no user with this id exists, so Prisma throws P2025 here,
        // after the two writes above have already been issued on this same tx client.
        await tx.user.update({ where: { id: 999999 }, data: { name: "unreachable" } });
      }),
    ).rejects.toBeTruthy();

    const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.raceAdmin } });
    expect(after.role).toBe(before.role);
    const afterModules = (
      await prisma.userModuleGrant.findMany({ where: { userId: ctx.userIds.raceAdmin }, select: { module: true } })
    ).map((row) => row.module);
    expect(afterModules.sort()).toEqual(beforeModules.sort());
  });

  it("ENTITY ADMINISTRATION regression: PATCH /api/entities/:id still succeeds normally when the actor's authorization is unchanged throughout", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .patch(`/api/entities/${ctx.entityIds.uae}`)
      .set("X-CSRF-Token", csrf)
      .send({ name: "UAE Operations" });
    expect(res.status).toBe(200);
  });

  it("LEAD REASSIGNMENT regression: PATCH /api/leads/:id owner reassignment still succeeds normally when the actor's authorization is unchanged throughout", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    const originalOwnerId = lead.ownerId;
    try {
      const res = await agent
        .patch(`/api/leads/${ctx.leadIds.uae}`)
        .set("X-CSRF-Token", csrf)
        .send({
          customerName: lead.customerName,
          companyName: lead.companyName,
          companyAddress: lead.companyAddress,
          city: lead.city,
          state: lead.state,
          country: "uae",
          contactPerson: lead.contactPerson,
          email: lead.email,
          phone: lead.phone,
          ownerId: ctx.userIds.adminUae,
        });
      expect(res.status).toBe(200);
    } finally {
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalOwnerId } });
    }
  });

});

describe("16. Sprint 0.2E.4 — cross-module integration verification (normal business operations, entity association)", () => {
  // Focused additions only, for modules/operations the existing suite does not yet exercise at
  // all: lead creation, the products module, the reminders module, and a normal quotation
  // revision. Everything else in the stated verification scope (login, entity switching, user
  // administration, entity administration, lead reassignment, quotation preview/submission
  // internals, document management, dashboard, reports) is already covered by describe blocks
  // 1-15 and is reused here, not repeated.

  it("lead creation gets its entityId from the actor's active entity, not from the request body (no such field is accepted)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .post("/api/leads")
      .set("X-CSRF-Token", csrf)
      .send({
        customerName: "0.2E.4 Fixture Contact",
        companyName: "0.2E.4 Fixture Co",
        companyAddress: "1 Fixture Way",
        city: "Fixture City",
        state: "Fixture State",
        country: "united arab emirates",
        contactPerson: "Fixture Contact",
        email: "e2e4-create@security-test.invalid",
        phone: "+000000001",
        ownerId: ctx.userIds.adminUae,
      });
    expect(res.status).toBe(201);
    try {
      const created = await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id } });
      expect(created.entityId).toBe(ctx.entityIds.uae);
    } finally {
      await prisma.lead.delete({ where: { id: res.body.lead.id } });
    }
  });

  it("products module: a product created while active in one entity is invisible while active in the other, visible again on switching back", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    let csrf = await refreshCsrfToken(agent);
    await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });

    csrf = await refreshCsrfToken(agent);
    const create = await agent
      .post("/api/products")
      .set("X-CSRF-Token", csrf)
      .send({ code: "SECTEST-0.2E.4", description: "Fixture product", prices: { AED: 10 } });
    expect(create.status).toBe(201);
    const productId = create.body.product.id;

    try {
      const sameEntity = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4" });
      expect(sameEntity.body.products.map((p: { code: string }) => p.code)).toContain("SECTEST-0.2E.4");

      csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.india });
      const otherEntity = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4" });
      expect(otherEntity.body.products).toHaveLength(0);

      csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      const backInUae = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4" });
      expect(backInUae.body.products.map((p: { code: string }) => p.code)).toContain("SECTEST-0.2E.4");
    } finally {
      await prisma.product.delete({ where: { id: productId } });
    }
  });

  it("reminders module: due-reminder lists are scoped to the caller's active entity, reusing the same lead-visibility rule as the leads module", async () => {
    try {
      const overdue = new Date(Date.now() - 60 * 60 * 1000);
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { nextFollowUpAt: overdue } });
      await prisma.lead.update({ where: { id: ctx.leadIds.india }, data: { nextFollowUpAt: overdue } });

      const uaeAgent = await loginAs(app, emailOf("adminUae"));
      const uaeRes = await uaeAgent.get("/api/reminders").query({ filter: "all" });
      expect(uaeRes.status).toBe(200);
      const uaeIds = uaeRes.body.reminders.map((lead: { id: number }) => lead.id);
      expect(uaeIds).toContain(ctx.leadIds.uae);
      expect(uaeIds).not.toContain(ctx.leadIds.india);

      const indiaAgent = await loginAs(app, emailOf("adminIndia"));
      const indiaRes = await indiaAgent.get("/api/reminders").query({ filter: "all" });
      expect(indiaRes.status).toBe(200);
      const indiaIds = indiaRes.body.reminders.map((lead: { id: number }) => lead.id);
      expect(indiaIds).toContain(ctx.leadIds.india);
      expect(indiaIds).not.toContain(ctx.leadIds.uae);
    } finally {
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { nextFollowUpAt: null } });
      await prisma.lead.update({ where: { id: ctx.leadIds.india }, data: { nextFollowUpAt: null } });
    }
  });

  it("dashboard and reports remain reachable and entity-scoped after this sprint's transaction changes (regression, reusing existing endpoints)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const dashboard = await agent.get("/api/dashboard");
    expect(dashboard.status).toBe(200);

    const adminAgent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(adminAgent);
    await adminAgent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
    const reports = await adminAgent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31" });
    expect(reports.status).toBe(200);
  });

  it("SPRINT 0.2F: quotation revision (POST /:leadId/revision) succeeds on a released quotation and stays attached to the same lead/entity (synthetic fixture state, no application-code change)", async () => {
    // createQuotationRevision only accepts a released/accepted/rejected/expired quotation; the
    // seeded fixture quotation is a draft, so this test synthetically advances the fixture lead
    // and quotation to "released" state directly via Prisma (not through the application's own
    // release/submit workflow, which is out of this verification sprint's scope), exercises the
    // real route, then restores the original fixture state exactly.
    const originalLead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    const originalQuotation = await prisma.quotation.findUniqueOrThrow({ where: { leadId: ctx.leadIds.uae } });
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { status: "quotation_released" } });
    await prisma.quotation.update({ where: { id: originalQuotation.id }, data: { status: "released" } });

    try {
      const agent = await loginAs(app, emailOf("adminUae"));
      const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .post(`/api/quotations/${ctx.leadIds.uae}/revision`)
        .set("X-CSRF-Token", csrf)
        .send({ reason: "Negotiation" });
      expect(res.status).toBe(200);

      const afterQuotation = await prisma.quotation.findUniqueOrThrow({ where: { id: originalQuotation.id } });
      expect(afterQuotation.leadId).toBe(ctx.leadIds.uae);
      expect(afterQuotation.revision).toBe(originalQuotation.revision + 1);
      expect(afterQuotation.status).toBe("draft");

      const afterLead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
      expect(afterLead.entityId).toBe(ctx.entityIds.uae);
      expect(afterLead.status).toBe("quotation");
    } finally {
      await prisma.quotationRevisionSnapshot.deleteMany({ where: { leadId: ctx.leadIds.uae } });
      await prisma.quotation.update({
        where: { id: originalQuotation.id },
        data: {
          status: originalQuotation.status,
          revision: originalQuotation.revision,
          quotationNumber: originalQuotation.quotationNumber,
          releasedAt: originalQuotation.releasedAt,
          sentAt: originalQuotation.sentAt,
          outcomeAt: originalQuotation.outcomeAt,
          outcomeReason: originalQuotation.outcomeReason,
          wizardStep: originalQuotation.wizardStep,
        },
      });
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { status: originalLead.status } });
    }
  });
});
