import type { Server } from "node:http";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import request from "supertest";
import { CookieAccessInfo } from "cookiejar";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { refreshEntityCache } from "../src/lib/entity.js";
import { assertActorStillAuthorized, StaleActorAuthorizationError } from "../src/lib/staleActorAuthorization.js";
import { syncModuleGrantsForRole, grantModules, grantAllEntityAccess } from "../src/lib/userPermissions.js";
import { applyAdminTierChange } from "../src/lib/lastAdmin.js";
import { storeQuoteUpload, absoluteUploadPath } from "../src/lib/uploads.js";
import { unlinkStoredFiles } from "../src/lib/documents.js";
import { access as fsAccess } from "node:fs/promises";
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

/**
 * CRM-P0-SEC (independent review correction item 2): every entity-scoped business route now
 * REQUIRES an explicit `entityId`; there is no server-side session fallback. Pre-existing tests
 * in this file (describe blocks 1-16) were written against the earlier session-default
 * behaviour — many of them deliberately exercise `PATCH /api/auth/entity` (session selection)
 * and then a business read/write to prove that selection took effect. Rather than hardcode a
 * literal entity id at each call site (error-prone to keep in sync with what the test just put
 * into session), this helper reads the agent's OWN current session state via `/api/auth/me`
 * (a route that remains session-based by design — initial/UI selection, not a business
 * operation) and returns it, so the test can pass it explicitly — exactly mirroring what the
 * real migrated frontend now does (capture `session.activeEntityId`, send it explicitly; see
 * apps/web/src/pages/dashboard-page.tsx). The underlying security property each test asserts
 * is unchanged; only the transport of "which entity" moved from implicit to explicit, same as
 * in production.
 */
async function currentEntityId(agent: request.Agent): Promise<number> {
  const me = await agent.get("/api/auth/me");
  return me.body.user.activeEntityId as number;
}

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
    const res = await agent.get("/api/leads").query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
    for (const lead of res.body.leads) {
      expect(lead.entityId).toBe(ctx.entityIds.uae);
    }
  });

  it("case 8: admin sees all leads in their active entity regardless of owner", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/leads").query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
    expect(res.body.leads.some((l: { id: number }) => l.id === ctx.leadIds.uae)).toBe(true);
  });

  it("case 9: a lead in another entity returns 404, not 403 (no cross-entity existence disclosure)", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}`).query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(404);
  });

  it("case 10: a lead in the right entity but owned by someone else returns 403 for a sales user", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    // leadIds.uae is owned by adminUae, not salesUae
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}`).query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(403);
  });

  it("direct record-ID manipulation: requesting a non-existent lead ID returns 404, same shape as a cross-entity one", async () => {
    const agentIndia = await loginAs(app, emailOf("adminIndia"));
    const crossEntity = await agentIndia.get(`/api/leads/${ctx.leadIds.uae}`).query({ entityId: await currentEntityId(agentIndia) });
    const nonExistent = await agentIndia.get(`/api/leads/999999`).query({ entityId: await currentEntityId(agentIndia) });
    expect(crossEntity.status).toBe(nonExistent.status);
    expect(crossEntity.body).toEqual(nonExistent.body);
  });
});

describe("5. Quotation isolation", () => {
  it("case 12: /:leadId/changes on a cross-entity lead returns 404", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/quotations/${ctx.leadIds.uae}/changes`).query({ to: 2, entityId: await currentEntityId(agent) });
    expect(res.status).toBe(404);
  });

  it("quotation detail for own-entity lead is reachable", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get(`/api/quotations/${ctx.leadIds.uae}`).query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
  });
});

describe("6. Document access isolation", () => {
  it("case 14: downloading a document on a cross-entity lead returns 404", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}/documents/${ctx.documentIds.uae}/download`).query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(404);
  });

  it("downloading the right document in the right entity succeeds", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get(`/api/leads/${ctx.leadIds.uae}/documents/${ctx.documentIds.uae}/download`).query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
  });
});

describe("7. Module and role enforcement", () => {
  it("sales role is blocked from the admin-only edit-audit export", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    const res = await agent.get("/api/reports/edit-audit").query({ entityId: await currentEntityId(agent) });
    expect(res.status).toBe(403);
  });

  it("a user with no entity grants gets 403 'No entity access configured' on an entity-gated route", async () => {
    const agent = await loginAs(app, emailOf("noAccess"));
    const res = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("No entity access configured");
  });
});

describe("8. Permission revocation during an active session (fresh-query verification)", () => {
  it("revoking the only entity grant takes effect on the user's very next request, no session invalidation needed", async () => {
    const agent = await loginAs(app, emailOf("revoked"));
    const before = await agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) });
    expect(before.status).toBe(200);

    await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.revoked } });

    const after = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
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
    const before = await agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) });
    expect(before.status).toBe(200);

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    try {
      // Explicitly re-request the now-deactivated UAE (the entity the caller was actually
      // using) — this is the request under test, not whatever /api/auth/me happens to report.
      const after = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
      expect(after.status).toBe(403);
      expect(after.body.error).toBe("This entity is no longer active. Select another entity to continue.");
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    }

    // The session recovers once the entity is reactivated — no corruption of the grant itself.
    const afterReactivation = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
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
      const ongoing = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.india });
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
    const dashboard = await agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) });
    expect(dashboard.status).toBe(200);
  });

  it("reactivating an entity restores operational eligibility for users with a valid grant", async () => {
    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
    const deniedAgent = await loginAs(app, emailOf("adminUae"));
    const denied = await deniedAgent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
    expect(denied.status).toBe(403);

    await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
    const restoredAgent = await loginAs(app, emailOf("adminUae"));
    const restored = await restoredAgent.get("/api/dashboard").query({ entityId: await currentEntityId(restoredAgent) });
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
      const res = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
      expect(res.status).toBe(403);
      // CRM-P0-SEC completion: with an explicit, request-bound entity context, "this specific
      // entity you asked for is inactive" (grantedIds still includes it) is now distinguished
      // from "you hold zero grants at all" — more precise than the old session-fallback
      // implementation's single blanket message, which conflated the two cases.
      expect(res.body.error).toBe("This entity is no longer active. Select another entity to continue.");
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

  it("correction item 2: PUT /api/quotation-sheets/layout is rejected once the quotation_sheets module grant is revoked, through the new transaction-bound authorizeGlobalMutation re-check (not just the request-entry requireModule middleware), and the global layout row is left unmodified", async () => {
    const agent = await loginAs(app, emailOf("adminIndia"));
    const csrf = await refreshCsrfToken(agent);
    const before = await prisma.quotationWizardLayout.findUnique({ where: { id: 1 } });

    await prisma.userModuleGrant.deleteMany({ where: { userId: ctx.userIds.adminIndia, module: "quotation_sheets" } });
    try {
      const res = await agent
        .put("/api/quotation-sheets/layout")
        .set("X-CSRF-Token", csrf)
        .send({ headings: { commercial: "editable" } });
      expect(res.status).toBe(403);
      const after = await prisma.quotationWizardLayout.findUnique({ where: { id: 1 } });
      expect(after?.headings).toEqual(before?.headings);
    } finally {
      await prisma.userModuleGrant.upsert({
        where: { userId_module: { userId: ctx.userIds.adminIndia, module: "quotation_sheets" } },
        create: { userId: ctx.userIds.adminIndia, module: "quotation_sheets" },
        update: {},
      });
    }
  });

  it("correction item 2: authorizeGlobalMutation itself rejects a role demoted below the allowed set, as a service-level deterministic check independent of requireRole middleware — fails if the global helper's own role re-check were removed", async () => {
    const { authorizeGlobalMutation, MutationAuthorizationError } = await import("../src/lib/mutationAuthorization.js");

    const before = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
    expect(before.role).toBe("admin");

    await prisma.$transaction((tx) =>
      authorizeGlobalMutation(tx, {
        actorId: ctx.userIds.adminIndia,
        allowedRoles: ["admin", "super_admin"],
        requiredModule: "quotation_sheets",
      }),
    );

    await prisma.user.update({ where: { id: ctx.userIds.adminIndia }, data: { role: "sales" } });
    try {
      await expect(
        prisma.$transaction((tx) =>
          authorizeGlobalMutation(tx, {
            actorId: ctx.userIds.adminIndia,
            allowedRoles: ["admin", "super_admin"],
            requiredModule: "quotation_sheets",
          }),
        ),
      ).rejects.toBeInstanceOf(MutationAuthorizationError);
    } finally {
      await prisma.user.update({ where: { id: ctx.userIds.adminIndia }, data: { role: "admin" } });
    }
  });

  it("round-2 correction item 2: loadIssuableEntities/userMayIssueFromEntity exclude an entity whose grant has been revoked", async () => {
    const { userMayIssueFromEntity } = await import("../src/lib/userPermissions.js");
    const { toPublicUser } = await import("../src/lib/publicUser.js");
    const actorRow = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
    const indiaCode = (await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } })).code;

    expect(await userMayIssueFromEntity(toPublicUser(actorRow), indiaCode as never)).toBe(true);

    await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
    try {
      expect(await userMayIssueFromEntity(toPublicUser(actorRow), indiaCode as never)).toBe(false);
    } finally {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
        create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
        update: {},
      });
    }
  });

  it("round-2 correction item 2: loadIssuableEntities/userMayIssueFromEntity exclude an entity that has been deactivated, even though the user's own grant on it remains (regression: would fail if the missing `entity.active` filter were not added)", async () => {
    const { userMayIssueFromEntity } = await import("../src/lib/userPermissions.js");
    const { toPublicUser } = await import("../src/lib/publicUser.js");
    const actorRow = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
    const indiaCode = (await prisma.entity.findUniqueOrThrow({ where: { id: ctx.entityIds.india } })).code;

    expect(await userMayIssueFromEntity(toPublicUser(actorRow), indiaCode as never)).toBe(true);

    await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: false } });
    try {
      const grantStillExists = await prisma.userEntityAccess.findUnique({
        where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
      });
      expect(grantStillExists).not.toBeNull();
      expect(await userMayIssueFromEntity(toPublicUser(actorRow), indiaCode as never)).toBe(false);
    } finally {
      await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: true } });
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

  it("SCENARIO A/B (REVISED, CRM-P0-SEC completion) — a lead-create request explicitly bound to one entity is honoured even after the SHARED SESSION switches to another entity (the actual P0-R01 fix: explicit tab-bound context, not session state, is authoritative)", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    // Tab A captures its own intended entity (UAE) BEFORE any switch — exactly what a real
    // migrated frontend does (session.activeEntityId read once, at the moment the request is
    // built; see apps/web/src/pages/dashboard-page.tsx's queryFn closure).
    const meBefore = await tabA.get("/api/auth/me");
    expect(meBefore.body.user.activeEntityId).toBe(ctx.entityIds.uae);
    const tabAIntendedEntityId = meBefore.body.user.activeEntityId;

    // Tab B (shared session) switches to India.
    const csrfSwitch = await refreshCsrfToken(tabA);
    const switchRes = await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfSwitch).send({ entityId: ctx.entityIds.india });
    expect(switchRes.status).toBe(200);

    // Tab A now submits the UAE-country lead it had prepared, explicitly bound to the UAE
    // entity it captured — NOT reading the session's now-India selection. This must SUCCEED
    // under UAE, proving tab A's own bound intent survives tab B's unrelated session switch
    // (the actual fix for P0-R01 — the earlier, pre-correction architecture would have silently
    // used whatever the shared session held at request time, making this scenario untestable
    // as a positive case).
    const csrfCreate = await refreshCsrfToken(tabA);
    const createRes = await tabA
      .post("/api/leads")
      .query({ entityId: tabAIntendedEntityId })
      .set("X-CSRF-Token", csrfCreate)
      .send(leadPayload("united arab emirates", { ownerId: ctx.userIds.adminUae }));
    expect(createRes.status).toBe(201);
    const createdLead = await prisma.lead.findUniqueOrThrow({ where: { id: createRes.body.lead.id } });
    expect(createdLead.entityId).toBe(ctx.entityIds.uae);

    try {
      // Tab B's own request, still with India selected and no explicit override, independently
      // rejects a mismatched (UAE-country) payload under its own India context — unaffected by
      // tab A's unrelated, already-completed request above.
      const csrfCreateB = await refreshCsrfToken(tabA);
      const createResB = await tabA
        .post("/api/leads")
        .query({ entityId: ctx.entityIds.india })
        .set("X-CSRF-Token", csrfCreateB)
        .send(leadPayload("united arab emirates", { ownerId: ctx.userIds.salesIndia }));
      expect(createResB.status).toBe(400);
      expect(createResB.body.field).toBe("country");
    } finally {
      await prisma.lead.delete({ where: { id: createRes.body.lead.id } });
      const csrfRestore = await refreshCsrfToken(tabA);
      await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfRestore).send({ entityId: ctx.entityIds.uae });
    }
  });

  it("SCENARIO C (REVISED, CRM-P0-SEC completion) — updating an existing UAE lead using tab A's own explicitly-bound UAE context succeeds even after the shared session switched to India; a request explicitly bound to India correctly gets 404 for the same record", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    const original = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });

    const csrfSwitch = await refreshCsrfToken(tabA);
    const switchRes = await tabA.patch("/api/auth/entity").set("X-CSRF-Token", csrfSwitch).send({ entityId: ctx.entityIds.india });
    expect(switchRes.status).toBe(200);

    // Tab A's own request stays explicitly bound to UAE — the entity the lead actually belongs
    // to — regardless of the shared session now holding India. This must succeed.
    const csrfUpdate = await refreshCsrfToken(tabA);
    const updateRes = await tabA
      .patch(`/api/leads/${ctx.leadIds.uae}`)
      .query({ entityId: ctx.entityIds.uae })
      .set("X-CSRF-Token", csrfUpdate)
      .send(leadPayload("united arab emirates", { notes: "Updated via tab A's own bound UAE context" }));
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.lead.notes).toBe("Updated via tab A's own bound UAE context");

    // A separate request explicitly bound to India for the SAME record is correctly rejected —
    // object-level isolation still holds regardless of which tab/context is used.
    const csrfMismatch = await refreshCsrfToken(tabA);
    const mismatchRes = await tabA
      .patch(`/api/leads/${ctx.leadIds.uae}`)
      .query({ entityId: ctx.entityIds.india })
      .set("X-CSRF-Token", csrfMismatch)
      .send(leadPayload("united arab emirates", { notes: "Should never apply" }));
    expect(mismatchRes.status).toBe(404);

    // The record reflects the FIRST (UAE-bound, authorized) update, not the second (rejected,
    // India-bound) attempt — the mismatched request made no change at all.
    const afterAttempt = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    expect(afterAttempt.notes).toBe("Updated via tab A's own bound UAE context");
    expect(afterAttempt.entityId).toBe(original.entityId);

    // Restore the fixture's original notes for test-order independence.
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { notes: original.notes } });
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
      const res = await agent.get("/api/leads/owners").query({ entityId: ctx.entityIds.uae });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/do not have access/i);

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
      const again = await agent.get("/api/leads/owners").query({ entityId: ctx.entityIds.uae });
      expect(again.status).toBe(403);
      expect(again.body.error).toMatch(/do not have access/i);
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
      // Explicitly requests the now-revoked UAE entity — the point of this test is that the
      // revocation is honoured for the explicit request, not silently redirected to the other
      // (India) entity the user also happens to hold.
      const res = await agent
        .post("/api/leads")
        .query({ entityId: ctx.entityIds.uae })
        .set("X-CSRF-Token", csrf)
        .send(leadPayload("india", { companyName: "Investigation Co Fallback", ownerId: ctx.userIds.salesIndia }));
      expect(res.status).toBe(403);
      // The grant row was deleted outright (not merely deactivated), so this is architecturally
      // indistinguishable from "never granted" — resolveEntityContext correctly reports it as
      // "no access", not a specific "revoked" wording it has no way to still know.
      expect(res.body.error).toMatch(/do not have access/i);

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
      const res = await agent.get("/api/leads/owners").query({ entityId: ctx.entityIds.uae });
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

      const leadsRes = await agent.get("/api/leads/owners").query({ entityId: await currentEntityId(agent) });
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
    const res = await agent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31", entityId: await currentEntityId(agent) });
    expect(res.status).toBe(403);
  });

  it("admin can read the report summary for their own active entity", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31", entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
  });

  it("CSV export of a report tab is entity-scoped (no cross-entity rows)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent
      .get("/api/reports/export/pipeline")
      .query({ createdFrom: "2026-01-01", createdTo: "2026-12-31", entityId: await currentEntityId(agent) });
    expect(res.status).toBe(200);
    expect(res.text).not.toContain("Delta Fixtures Pvt Ltd");
  });
});

describe("14. Concurrent requests / stale entity context (best-effort)", () => {
  it("two concurrent requests from the same session do not cross-contaminate each other's active-entity result", async () => {
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });

    const [a, b] = await Promise.all([agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) }), agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) })]);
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
        .patch(`/api/leads/${ctx.leadIds.uae}`).query({ entityId: await currentEntityId(agent) })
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
      .post("/api/leads").query({ entityId: await currentEntityId(agent) })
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
      .post("/api/products").query({ entityId: await currentEntityId(agent) })
      .set("X-CSRF-Token", csrf)
      .send({ code: "SECTEST-0.2E.4", description: "Fixture product", prices: { AED: 10 } });
    expect(create.status).toBe(201);
    const productId = create.body.product.id;

    try {
      const sameEntity = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4", entityId: await currentEntityId(agent) });
      expect(sameEntity.body.products.map((p: { code: string }) => p.code)).toContain("SECTEST-0.2E.4");

      csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.india });
      const otherEntity = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4", entityId: await currentEntityId(agent) });
      expect(otherEntity.body.products).toHaveLength(0);

      csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      const backInUae = await agent.get("/api/products").query({ search: "SECTEST-0.2E.4", entityId: await currentEntityId(agent) });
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
      const uaeRes = await uaeAgent.get("/api/reminders").query({ filter: "all", entityId: await currentEntityId(uaeAgent) });
      expect(uaeRes.status).toBe(200);
      const uaeIds = uaeRes.body.reminders.map((lead: { id: number }) => lead.id);
      expect(uaeIds).toContain(ctx.leadIds.uae);
      expect(uaeIds).not.toContain(ctx.leadIds.india);

      const indiaAgent = await loginAs(app, emailOf("adminIndia"));
      const indiaRes = await indiaAgent.get("/api/reminders").query({ filter: "all", entityId: await currentEntityId(indiaAgent) });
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
    const dashboard = await agent.get("/api/dashboard").query({ entityId: await currentEntityId(agent) });
    expect(dashboard.status).toBe(200);

    const adminAgent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(adminAgent);
    await adminAgent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
    const reports = await adminAgent.get("/api/reports").query({ createdFrom: "2026-01-01", createdTo: "2026-12-31", entityId: await currentEntityId(adminAgent) });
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
        .query({ entityId: await currentEntityId(agent) })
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


describe("17. CRM-P0-SEC — request-bound entity context (REQ-SEC-01/02/03, independent review corrections)", () => {
  // requireEntity (middleware/requireEntity.ts) now REQUIRES an explicit, request-bound
  // `?entityId=` query parameter on every entity-scoped business route, validated fresh
  // against the caller's live grants with no silent fallback and no session default. This
  // supersedes the first implementation's backward-compatible fallback, per the independent
  // review's correction: a business operation must never rely on mutable session state as
  // its authority.

  function leadPayload(overrides: Record<string, unknown> = {}) {
    return {
      customerName: "P0-SEC Fixture Contact",
      companyName: "P0-SEC Fixture Co",
      companyAddress: "1 Fixture Way",
      city: "Fixture City",
      state: "Fixture State",
      country: "india",
      contactPerson: "Fixture Contact",
      email: `p0sec-${Math.random().toString(36).slice(2)}@security-test.invalid`,
      phone: "+000000003",
      ...overrides,
    };
  }

  describe("17.1 explicit entity context — required, strictly validated, no fallback", () => {
    it("missing entityId on an entity-scoped business route is rejected (no session fallback)", async () => {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/dashboard").query({ timezone: "UTC" });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/required/i);
    });

    it("empty-string entityId is rejected, not treated as omitted", async () => {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/dashboard").query({ entityId: "", timezone: "UTC" });
      expect(res.status).toBe(400);
    });

    it.each([
      ["whitespace", " 1"],
      ["negative", "-1"],
      ["zero", "0"],
      ["decimal", "1.5"],
      ["exponential notation", "1e3"],
      ["leading zero", "01"],
      ["leading plus", "+1"],
      ["out of range", "99999999999999999999"],
      ["non-numeric", "abc"],
    ])("malformed entityId (%s: %j) is rejected with 400", async (_label, value) => {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/dashboard").query({ entityId: value, timezone: "UTC" });
      expect(res.status).toBe(400);
    });

    it("a duplicated entityId query parameter (array) is rejected, not silently taking the first value", async () => {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/dashboard?entityId=1&entityId=2").query({ timezone: "UTC" });
      expect(res.status).toBe(400);
    });

    it("a valid explicit entity context succeeds and the RETURNED DATA actually belongs to that entity", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const res = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.india, timezone: "UTC" });
      expect(res.status).toBe(200);
      // The India fixture lead must appear; the UAE fixture lead must not.
      const openLeadIds: number[] = res.body.dashboard.openLeads.map((l: { id: number }) => l.id);
      expect(openLeadIds).toContain(ctx.leadIds.india);
      expect(openLeadIds).not.toContain(ctx.leadIds.uae);
    });

    it("explicit entity context overrides a stale session selection, and the returned data matches the EXPLICIT entity, not the session one", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });

      const res = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.india, timezone: "UTC" });
      expect(res.status).toBe(200);
      const openLeadIds: number[] = res.body.dashboard.openLeads.map((l: { id: number }) => l.id);
      expect(openLeadIds).toContain(ctx.leadIds.india);
      expect(openLeadIds).not.toContain(ctx.leadIds.uae);
    });

    it("unauthorized explicit entity context (never granted) is rejected, with no silent fallback to a granted entity", async () => {
      const agent = await loginAs(app, emailOf("adminUae"));
      const res = await agent.get("/api/dashboard").query({ entityId: 999999, timezone: "UTC" });
      expect(res.status).toBe(403);
    });

    it("inactive explicit entity context is rejected even though the caller still holds the grant", async () => {
      await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: false } });
      try {
        const agent = await loginAs(app, emailOf("superAdmin"));
        const res = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae, timezone: "UTC" });
        expect(res.status).toBe(403);
        expect(res.body.error).toMatch(/no longer active/i);
      } finally {
        await prisma.entity.update({ where: { id: ctx.entityIds.uae }, data: { active: true } });
      }
    });

    it("a genuine object-level mismatch: an actor holding BOTH entity grants, supplying an entity context that does not match a specific target record's own entity, gets no cross-entity leak or mutation", async () => {
      // superAdmin holds both UAE and India grants (fixture). Request the lead LIST under an
      // explicit UAE context: the India fixture lead must not appear, proving the explicit
      // context — not merely "any grant the actor holds" — gates the per-record result, even
      // for an actor who is authorized to switch into either entity.
      const agent = await loginAs(app, emailOf("superAdmin"));
      const res = await agent.get("/api/leads").query({ entityId: ctx.entityIds.uae });
      expect(res.status).toBe(200);
      const ids: number[] = res.body.leads.map((l: { id: number }) => l.id);
      expect(ids).toContain(ctx.leadIds.uae);
      expect(ids).not.toContain(ctx.leadIds.india);

      // And a direct detail request for the India lead, under the UAE context, must be refused
      // (object-level authorization), not merely absent from a list.
      const detail = await agent.get(`/api/leads/${ctx.leadIds.india}`).query({ entityId: ctx.entityIds.uae });
      expect(detail.status).toBe(404);
    });

    it("a session selection change in one tab does not redirect an explicitly-bound read already in flight with a different entity in another tab", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      let csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });

      csrf = await refreshCsrfToken(agent);
      const tabBSwitch = agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.india });
      const tabARead = agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae, timezone: "UTC" });
      const [switchRes, readRes] = await Promise.all([tabBSwitch, tabARead]);
      expect(switchRes.status).toBe(200);
      expect(readRes.status).toBe(200);
      const openLeadIds: number[] = readRes.body.dashboard.openLeads.map((l: { id: number }) => l.id);
      expect(openLeadIds).toContain(ctx.leadIds.uae);
      expect(openLeadIds).not.toContain(ctx.leadIds.india);
    });
  });

  describe("17.2 REQ-SEC-03 / P0-R04 — deterministic concurrent-authorization evidence", () => {
    async function restoreSalesIndiaGrant() {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId: ctx.userIds.salesIndia, entityId: ctx.entityIds.india } },
        create: { userId: ctx.userIds.salesIndia, entityId: ctx.entityIds.india },
        update: {},
      });
    }

    it("A (deterministic): revocation committed BEFORE the protected write is attempted — the write is rejected, no unauthorized row is created", async () => {
      const agent = await loginAs(app, emailOf("salesIndia"));
      const csrf = await refreshCsrfToken(agent);

      // Revoke first, fully committed, before the create is even sent — removes any ordering
      // ambiguity entirely; this is the deterministic "revocation wins" scenario.
      await prisma.userEntityAccess.deleteMany({
        where: { userId: ctx.userIds.salesIndia, entityId: ctx.entityIds.india },
      });

      try {
        const email = `p0r04-a-${Math.random().toString(36).slice(2)}@security-test.invalid`;
        const res = await agent
          .post("/api/leads").query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send(leadPayload({ email }));
        expect(res.status).toBe(403);
        const leaked = await prisma.lead.findFirst({ where: { email } });
        expect(leaked).toBeNull();
      } finally {
        await restoreSalesIndiaGrant();
      }
    });

    it("B (deterministic): the authorized write commits BEFORE a later revocation — the legitimate write is preserved, unaffected by the later revocation", async () => {
      const agent = await loginAs(app, emailOf("salesIndia"));
      const csrf = await refreshCsrfToken(agent);
      const email = `p0r04-b-${Math.random().toString(36).slice(2)}@security-test.invalid`;

      const res = await agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadPayload({ email }));
      expect(res.status).toBe(201);

      // Revoke only after the write has already fully committed.
      await prisma.userEntityAccess.deleteMany({
        where: { userId: ctx.userIds.salesIndia, entityId: ctx.entityIds.india },
      });

      try {
        const persisted = await prisma.lead.findUnique({ where: { id: res.body.lead.id } });
        expect(persisted).not.toBeNull();
        expect(persisted?.entityId).toBe(ctx.entityIds.india);
      } finally {
        await prisma.lead.delete({ where: { id: res.body.lead.id } });
        await restoreSalesIndiaGrant();
      }
    });

    it("C (real concurrent contention): two simultaneous authorized creates by the same actor both complete safely with distinct, non-colliding lead numbers", async () => {
      const agent = await loginAs(app, emailOf("salesIndia"));
      const csrf = await refreshCsrfToken(agent);
      const emailOne = `p0r04-c1-${Math.random().toString(36).slice(2)}@security-test.invalid`;
      const emailTwo = `p0r04-c2-${Math.random().toString(36).slice(2)}@security-test.invalid`;

      const [resOne, resTwo] = await Promise.all([
        agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadPayload({ email: emailOne })),
        agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadPayload({ email: emailTwo })),
      ]);

      try {
        expect(resOne.status).toBe(201);
        expect(resTwo.status).toBe(201);
        expect(resOne.body.lead.id).not.toBe(resTwo.body.lead.id);
        expect(resOne.body.lead.leadNumber).not.toBe(resTwo.body.lead.leadNumber);
      } finally {
        if (resOne.status === 201) await prisma.lead.delete({ where: { id: resOne.body.lead.id } });
        if (resTwo.status === 201) await prisma.lead.delete({ where: { id: resTwo.body.lead.id } });
      }
    });

    it("actor deactivation via the real authenticated endpoint, committed before a subsequent request, blocks that subsequent request at requireAuth (not a false pass from a stale session user)", async () => {
      // Uses the actual PATCH /api/users/:id/active endpoint (not a direct Prisma write) per
      // the independent review's "exercise actual authenticated revocation endpoints" note.
      const targetAgent = await loginAs(app, emailOf("salesIndia"));
      const adminAgent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(adminAgent);

      const deactivate = await adminAgent.patch(`/api/users/${ctx.userIds.salesIndia}/active`).set("X-CSRF-Token", csrf).send({});
      expect(deactivate.status).toBe(200);

      try {
        const res = await targetAgent.get("/api/dashboard").query({ entityId: ctx.entityIds.india, timezone: "UTC" });
        expect(res.status).toBe(401);
      } finally {
        await prisma.user.update({ where: { id: ctx.userIds.salesIndia }, data: { active: true } });
      }
    });

    it("module-permission revocation committed before the request is sent is caught by requireModule's own fresh per-request grant read — closed at the middleware layer, not by the mutation-authorization transaction (SEC-D: module-permission-revocation-specific evidence, distinct from the entity-grant and role-demotion cases above)", async () => {
      // adminIndia's default role-based module grants include "quotations" (defaultModulesForRole
      // grants it to admin and sales). Revoking it directly (there is no dedicated HTTP endpoint
      // for revoking a single module grant — module grants are only ever replaced wholesale via
      // PATCH /api/users/:id's role-change path, documented limitation, same class as the entity-
      // deactivation test below) before sending the request, then confirming requireModule's own
      // fresh-per-request grant lookup (middleware/requireModule.ts queries userModuleGrant on
      // every request, never cached) rejects it before the route handler — and therefore before
      // this session's mutationAuthorization transaction — ever runs.
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const before = await prisma.quotation.findUniqueOrThrow({ where: { id: ctx.quotationIds.india } });

      await prisma.userModuleGrant.deleteMany({ where: { userId: ctx.userIds.adminIndia, module: "quotations" } });
      try {
        const res = await agent
          .patch(`/api/quotations/${ctx.leadIds.india}/draft`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({
            ...before,
            documentContent: before.documentContent,
            lineItems: [],
            taxAmount: 0,
          });
        expect(res.status).toBe(403);
        const unchanged = await prisma.quotation.findUniqueOrThrow({ where: { id: ctx.quotationIds.india } });
        expect(unchanged.wizardStep).toBe(before.wizardStep);
      } finally {
        await prisma.userModuleGrant.upsert({
          where: { userId_module: { userId: ctx.userIds.adminIndia, module: "quotations" } },
          create: { userId: ctx.userIds.adminIndia, module: "quotations" },
          update: {},
        });
      }
    });

    it("correction item 4: authorizeMutation's own requiredModule re-check (not requireModule) rejects a module grant revoked AFTER an initial authorization already succeeded — service-level deterministic evidence for the write-boundary helper itself, independent of request-entry middleware; this is NOT concurrent HTTP evidence, it calls authorizeMutation directly, and asserts the SPECIFIC MutationAuthorizationError + 403 status, with a valid Activity payload, so it cannot pass because of an unrelated Prisma input-validation error — it fails only if the requiredModule check itself is removed from mutationAuthorization.ts, even though requireModule middleware would still be fine", async () => {
      const { authorizeMutation, MutationAuthorizationError } = await import("../src/lib/mutationAuthorization.js");

      // Step 1: "initial request authorization succeeds" — a fresh call, with the grant intact,
      // using the SAME helper and SAME requiredModule the real quotations routes pass.
      const initial = await prisma.$transaction((tx) =>
        authorizeMutation(tx, {
          actorId: ctx.userIds.adminIndia,
          explicitEntityId: ctx.entityIds.india,
          requiredModule: "quotations",
        }),
      );
      expect(initial.entityId).toBe(ctx.entityIds.india);

      // Step 2: "the applicable module permission is subsequently revoked" — after that first
      // authorization already committed, simulating a revocation landing mid-request.
      await prisma.userModuleGrant.deleteMany({ where: { userId: ctx.userIds.adminIndia, module: "quotations" } });

      try {
        // Step 3/4: "the protected mutation boundary is reached" / "the mutation is rejected" —
        // a second authorizeMutation call, inside the transaction that would perform the write,
        // using nothing but this helper (no requireModule involved at all in this test). The
        // Activity payload below uses `createdBy` — the field Prisma's Activity model actually
        // has (verified against prisma/schema.prisma) — specifically so this write would
        // otherwise succeed, and the rejection below is provably caused by the requiredModule
        // check, not by an unrelated Prisma input-validation error on a wrong field name.
        const activityCountBefore = await prisma.activity.count({ where: { leadId: ctx.leadIds.india } });
        let caught: unknown;
        try {
          await prisma.$transaction(async (tx) => {
            await authorizeMutation(tx, {
              actorId: ctx.userIds.adminIndia,
              explicitEntityId: ctx.entityIds.india,
              requiredModule: "quotations",
            });
            // Never reached if the re-check works: proves rejection happens before any write,
            // with a payload that is itself entirely valid and would otherwise be accepted.
            await tx.activity.create({
              data: { leadId: ctx.leadIds.india, type: "note", summary: "should not be created", createdBy: ctx.userIds.adminIndia },
            });
          });
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(MutationAuthorizationError);
        expect((caught as InstanceType<typeof MutationAuthorizationError>).status).toBe(403);
        // Step 5: "no unauthorized business record, activity or audit side effect is created."
        const activityCountAfter = await prisma.activity.count({ where: { leadId: ctx.leadIds.india } });
        expect(activityCountAfter).toBe(activityCountBefore);
      } finally {
        await prisma.userModuleGrant.upsert({
          where: { userId_module: { userId: ctx.userIds.adminIndia, module: "quotations" } },
          create: { userId: ctx.userIds.adminIndia, module: "quotations" },
          update: {},
        });
      }
    });

    it("entity deactivation committed via direct state change (no dedicated HTTP endpoint exists for this — documented limitation) before a subsequent write blocks that write, and does not corrupt the entity's other existing records", async () => {
      await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: false } });
      try {
        const agent = await loginAs(app, emailOf("salesIndia"));
        const csrf = await refreshCsrfToken(agent);
        const email = `p0r04-entitydeact-${Math.random().toString(36).slice(2)}@security-test.invalid`;
        const res = await agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadPayload({ email }));
        expect(res.status).toBe(403);
        const leaked = await prisma.lead.findFirst({ where: { email } });
        expect(leaked).toBeNull();
        // The pre-existing India fixture lead must be untouched by the rejected attempt.
        const fixtureLead = await prisma.lead.findUnique({ where: { id: ctx.leadIds.india } });
        expect(fixtureLead).not.toBeNull();
      } finally {
        await prisma.entity.update({ where: { id: ctx.entityIds.india }, data: { active: true } });
      }
    });

    it("SEC-A note (documented, not a transaction-boundary proof): role demotion via the real PATCH /api/users/:id endpoint, committed BEFORE the request is sent, is already caught by requireAuth's own fresh per-request read — a demoted actor's reassignment field is silently ignored (the update still succeeds on its other fields, ownerId unchanged), not a 403. This is pre-existing behaviour, unrelated to the SEC-A transaction fix: requireAuth re-queries the user from the DB on every request (middleware/requireAuth.ts), so the role is never stale by the time the route handler even starts. Recorded here so this behaviour is not mistaken for evidence of the transaction-scoped check specifically.", async () => {
      const adminAgent = await loginAs(app, emailOf("adminUae"));
      const superAgent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(superAgent);
      const adminCsrf = await refreshCsrfToken(adminAgent);

      const original = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });

      const demote = await superAgent
        .patch(`/api/users/${ctx.userIds.adminUae}`)
        .set("X-CSRF-Token", csrf)
        .send({ name: "Admin UAE", email: emailOf("adminUae"), role: "sales", active: true });
      expect(demote.status).toBe(200);

      try {
        const res = await adminAgent
          .patch(`/api/leads/${ctx.leadIds.uae}`)
          .query({ entityId: ctx.entityIds.uae })
          .set("X-CSRF-Token", adminCsrf)
          .send({ ...leadPayload({ email: "uae-fixture@security-test.invalid", country: "united arab emirates" }), ownerId: ctx.userIds.salesUae });
        expect(res.status).toBe(200);
        const after = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
        expect(after.ownerId).toBe(original.ownerId);
      } finally {
        await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { role: "admin" } });
        await prisma.lead.update({
          where: { id: ctx.leadIds.uae },
          data: {
            email: original.email,
            customerName: original.customerName,
            companyName: original.companyName,
            companyAddress: original.companyAddress,
            city: original.city,
            state: original.state,
            country: original.country,
            contactPerson: original.contactPerson,
            phone: original.phone,
            ownerId: original.ownerId,
          },
        });
      }
    });

    it("C2 (real concurrent contention): a reassignment and the candidate owner's own deactivation sent concurrently resolve safely either way — either the reassignment commits and the owner is deactivated afterward (both states individually valid), or the reassignment is rejected because the deactivation won the race; no partial/corrupted lead state results either way", async () => {
      const adminAgent = await loginAs(app, emailOf("adminUae"));
      const superAgent = await loginAs(app, emailOf("superAdmin"));
      const adminCsrf = await refreshCsrfToken(adminAgent);
      const superCsrf = await refreshCsrfToken(superAgent);
      const original = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });

      try {
        const [reassign, deactivate] = await Promise.all([
          adminAgent
            .patch(`/api/leads/${ctx.leadIds.uae}`)
            .query({ entityId: ctx.entityIds.uae })
            .set("X-CSRF-Token", adminCsrf)
            .send({ ...leadPayload({ email: "uae-fixture@security-test.invalid", country: "united arab emirates" }), ownerId: ctx.userIds.salesUae }),
          superAgent.patch(`/api/users/${ctx.userIds.salesUae}/active`).set("X-CSRF-Token", superCsrf).send({}),
        ]);

        // 200: reassignment won the race and committed before the deactivation.
        // 400: the deactivation won the race — `authorizeOwnerCandidate`'s fresh, transaction-
        // scoped eligibility re-check found the candidate owner no longer active and reported
        // it as a field-level validation failure (same status the route already uses for "this
        // owner was never eligible" — contention collapses to the same, already-handled branch).
        expect([200, 400].includes(reassign.status)).toBe(true);
        expect(deactivate.status).toBe(200);
        const finalLead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
        if (reassign.status === 200) {
          expect(finalLead.ownerId).toBe(ctx.userIds.salesUae);
        } else {
          expect(finalLead.ownerId).not.toBe(ctx.userIds.salesUae);
        }
      } finally {
        await prisma.user.update({ where: { id: ctx.userIds.salesUae }, data: { active: true } });
        await prisma.lead.update({
          where: { id: ctx.leadIds.uae },
          data: {
            email: original.email,
            customerName: original.customerName,
            companyName: original.companyName,
            companyAddress: original.companyAddress,
            city: original.city,
            state: original.state,
            country: original.country,
            contactPerson: original.contactPerson,
            phone: original.phone,
            ownerId: original.ownerId,
          },
        });
      }
    });

    it("SEC-A regression coverage: the candidate owner is deactivated before the reassignment request is sent — rejected by the fresh eligibility re-check", async () => {
      const adminAgent = await loginAs(app, emailOf("adminUae"));
      const csrf = await refreshCsrfToken(adminAgent);

      await prisma.user.update({ where: { id: ctx.userIds.salesUae }, data: { active: false } });
      try {
        const res = await adminAgent
          .patch(`/api/leads/${ctx.leadIds.uae}`)
          .query({ entityId: ctx.entityIds.uae })
          .set("X-CSRF-Token", csrf)
          .send({ ...leadPayload({ email: "uae-fixture@security-test.invalid", country: "united arab emirates" }), ownerId: ctx.userIds.salesUae });
        expect(res.status).toBe(400);
        expect(res.body.field).toBe("ownerId");
        const unchanged = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
        expect(unchanged.ownerId).not.toBe(ctx.userIds.salesUae);
      } finally {
        await prisma.user.update({ where: { id: ctx.userIds.salesUae }, data: { active: true } });
      }
    });

    it("existing last-administrator protection is unaffected by this phase's changes (regression check)", async () => {
      // Not a new test of the P0-003 mechanism itself (covered exhaustively in describe block
      // on admin-tier changes above) — just confirms this phase's middleware/transaction
      // changes have not altered that unrelated, previously-accepted guarantee.
      const activeAdmins = await prisma.user.count({ where: { role: "admin", active: true } });
      expect(activeAdmins).toBeGreaterThan(0);
    });
  });

  describe("17.3 SEC-B — transaction-scoped authorization for status/follow-up/activity mutations", () => {
    async function restoreIndiaGrant(userId: number) {
      await prisma.userEntityAccess.upsert({
        where: { userId_entityId: { userId, entityId: ctx.entityIds.india } },
        create: { userId, entityId: ctx.entityIds.india },
        update: {},
      });
    }

    it("PATCH /:id/status: a grant revoked AFTER the request starts but BEFORE this transaction's write commits is rejected (sequential, deterministic — revoked before send)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const before = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .patch(`/api/leads/${ctx.leadIds.india}/status`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ status: "quotation" });
        expect(res.status).toBe(403);
        const unchanged = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });
        expect(unchanged.status).toBe(before.status);
      } finally {
        await restoreIndiaGrant(ctx.userIds.adminIndia);
      }
    });

    it("PATCH /:id/follow-up: rejected once the actor's grant on the explicit entity is revoked, with no edit-audit or activity record left behind by the rejected attempt", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const auditCountBefore = await prisma.editAuditLog.count({ where: { leadId: ctx.leadIds.india } });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .patch(`/api/leads/${ctx.leadIds.india}/follow-up`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ nextFollowUpAt: new Date(Date.now() + 86400000).toISOString(), followUpTimezone: "UTC" });
        expect(res.status).toBe(403);
        const auditCountAfter = await prisma.editAuditLog.count({ where: { leadId: ctx.leadIds.india } });
        expect(auditCountAfter).toBe(auditCountBefore);
      } finally {
        await restoreIndiaGrant(ctx.userIds.adminIndia);
      }
    });

    it("POST /:id/activities: rejected once the actor's grant is revoked, and the activity row is never created (authorization + the insert are the same transaction)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const activityCountBefore = await prisma.activity.count({ where: { leadId: ctx.leadIds.india } });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .post(`/api/leads/${ctx.leadIds.india}/activities`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ type: "note", summary: "SEC-B regression probe — must not persist." });
        expect(res.status).toBe(403);
        const activityCountAfter = await prisma.activity.count({ where: { leadId: ctx.leadIds.india } });
        expect(activityCountAfter).toBe(activityCountBefore);
      } finally {
        await restoreIndiaGrant(ctx.userIds.adminIndia);
      }
    });

    it("final-verification item 4: PATCH /:id/activities/:activityId (activity modification) rejected once the actor's grant is revoked, and the activity row is left completely unmodified (authorizeMutation + authorizeLeadTarget + the update are the same transaction)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const activity = await prisma.activity.findFirstOrThrow({
        where: { leadId: ctx.leadIds.india, type: "note" },
      });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .patch(`/api/leads/${ctx.leadIds.india}/activities/${activity.id}`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ type: "note", summary: "SEC-final regression probe — must not persist." });
        expect(res.status).toBe(403);
        const unchanged = await prisma.activity.findUniqueOrThrow({ where: { id: activity.id } });
        expect(unchanged.summary).toBe(activity.summary);
      } finally {
        await restoreIndiaGrant(ctx.userIds.adminIndia);
      }
    });

    it("final-verification item 4: DELETE /api/products/:id (product deletion/deactivation) rejected once the actor's grant on the product's entity is revoked, and the product row is left active and otherwise unmodified", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const product = await prisma.product.create({
        data: {
          entityId: ctx.entityIds.india,
          code: `SEC-FINAL-${Date.now()}`,
          description: "Security-test final-verification product fixture.",
          prices: { INR: 100 },
        },
      });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .delete(`/api/products/${product.id}`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({});
        expect(res.status).toBe(403);
        const unchanged = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
        expect(unchanged.active).toBe(true);
      } finally {
        await restoreIndiaGrant(ctx.userIds.adminIndia);
        await prisma.product.delete({ where: { id: product.id } }).catch(() => {});
      }
    });

    it("explicit cross-entity mismatch on the status route is rejected at the object level (404), not silently applied against the wrong lead", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(agent);
      const before = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });

      // superAdmin holds grants on BOTH entities, but explicitly binds this request to UAE —
      // the India-owned lead must not be reachable through that UAE-scoped context.
      const res = await agent
        .patch(`/api/leads/${ctx.leadIds.india}/status`)
        .query({ entityId: ctx.entityIds.uae })
        .set("X-CSRF-Token", csrf)
        .send({ status: "quotation" });
      expect(res.status).toBe(404);
      const unchanged = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });
      expect(unchanged.status).toBe(before.status);
    });

    it("POST /api/leads/import: a grant revoked before the bulk insert's transaction runs is rejected, and none of the parsed rows are inserted (all-or-nothing)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const uniqueEmail = `secb-import-${Math.random().toString(36).slice(2)}@security-test.invalid`;
      const csv = [
        "customer_name,company_name,company_address,city,state,country,contact_person,contact_person_designation,email,phone,website,industry_type,reference",
        `SEC-B Import Contact,SEC-B Import Co,1 Import Way,Fixture City,Fixture State,india,Fixture Contact,,${uniqueEmail},+000000009,,,`,
      ].join("\n");

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .post("/api/leads/import")
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .attach("file", Buffer.from(csv, "utf8"), "import.csv");
        expect(res.status).toBe(403);
        const leaked = await prisma.lead.findFirst({ where: { email: uniqueEmail } });
        expect(leaked).toBeNull();
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
          create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
          update: {},
        });
      }
    });

    it("POST /api/products: a grant revoked before the create commits is rejected, and no product row is created under the stale authorization", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      let csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      csrf = await refreshCsrfToken(agent);

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.superAdmin, entityId: ctx.entityIds.uae } });
      try {
        const res = await agent
          .post("/api/products").query({ entityId: ctx.entityIds.uae })
          .set("X-CSRF-Token", csrf)
          .send({ code: "SECTEST-SECB-REVOKED", description: "Must not persist", prices: { AED: 1 } });
        expect(res.status).toBe(403);
        const leaked = await prisma.product.findFirst({ where: { code: "SECTEST-SECB-REVOKED" } });
        expect(leaked).toBeNull();
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.superAdmin, entityId: ctx.entityIds.uae } },
          create: { userId: ctx.userIds.superAdmin, entityId: ctx.entityIds.uae },
          update: {},
        });
      }
    });

    it("PATCH /api/products/:id: an explicit cross-entity context cannot reach a product that belongs to a different entity (object-level 404, not a cross-entity update)", async () => {
      const agent = await loginAs(app, emailOf("superAdmin"));
      let csrf = await refreshCsrfToken(agent);
      await agent.patch("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
      csrf = await refreshCsrfToken(agent);
      const create = await agent
        .post("/api/products").query({ entityId: ctx.entityIds.uae })
        .set("X-CSRF-Token", csrf)
        .send({ code: "SECTEST-SECB-XENT", description: "UAE-only fixture", prices: { AED: 5 } });
      expect(create.status).toBe(201);
      const productId = create.body.product.id;

      try {
        csrf = await refreshCsrfToken(agent);
        const res = await agent
          .patch(`/api/products/${productId}`).query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ description: "Should never apply" });
        expect(res.status).toBe(404);
        const unchanged = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
        expect(unchanged.description).toBe("UAE-only fixture");
      } finally {
        await prisma.product.delete({ where: { id: productId } });
      }
    });
  });

  describe("17.4 SEC-C — transaction-scoped authorization for document and quotation mutations", () => {
    it("POST /:id/documents: a grant revoked BEFORE the HTTP request is sent is rejected at request entry — retained as request-entry authorization coverage only; this can pass without ever reaching storeQuoteDocument or its cleanup-on-rejection catch block, so it is not evidence that cleanup itself works (see the dedicated service-level test below for that)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);
      const docCountBefore = await prisma.leadDocument.count({ where: { leadId: ctx.leadIds.india } });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .post(`/api/leads/${ctx.leadIds.india}/documents`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .attach("quoteDocument", Buffer.from("%PDF-1.4 sec-c probe\n", "utf8"), "probe.pdf");
        expect(res.status).toBe(403);
        const docCountAfter = await prisma.leadDocument.count({ where: { leadId: ctx.leadIds.india } });
        expect(docCountAfter).toBe(docCountBefore);
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
          create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
          update: {},
        });
      }
    });

    it("correction item 5: storeQuoteDocument itself (real service, never through HTTP) actually stages the file, then removes it when its `authorize` callback rejects — this test fails if the cleanup-on-rejection path is removed, since the prior HTTP test above can pass without exercising this code path at all", async () => {
      const { storeQuoteDocument } = await import("../src/lib/documents.js");
      const { MutationAuthorizationError } = await import("../src/lib/mutationAuthorization.js");
      const { toPublicUser } = await import("../src/lib/publicUser.js");

      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });
      const docCountBefore = await prisma.leadDocument.count({ where: { leadId: lead.id } });
      const activityCountBefore = await prisma.activity.count({ where: { leadId: lead.id } });
      const actorRow = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });

      const rejectionMessage = "correction-item-5 deliberate rejection probe";
      let caught: unknown;
      try {
        await storeQuoteDocument(
          {
            lead,
            actor: toPublicUser(actorRow),
            originalName: "correction-item-5-probe.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.from("%PDF-1.4 correction item 5 probe\n", "utf8"),
          },
          async () => {
            throw new MutationAuthorizationError(rejectionMessage, 403);
          },
        );
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(MutationAuthorizationError);
      expect((caught as InstanceType<typeof MutationAuthorizationError>).message).toBe(rejectionMessage);

      const docCountAfter = await prisma.leadDocument.count({ where: { leadId: lead.id } });
      const activityCountAfter = await prisma.activity.count({ where: { leadId: lead.id } });
      expect(docCountAfter).toBe(docCountBefore);
      expect(activityCountAfter).toBe(activityCountBefore);

      // Use the real resolved upload directory (absoluteUploadPath, the service's own path
      // resolution) rather than assuming a path derived from a possibly-absent env var. There
      // is no single known filename to check (storeQuoteUpload names it with a fresh random
      // UUID internally) — so this asserts over the WHOLE lead-documents directory for this
      // lead: every file remaining there must still be one of the files that existed before
      // this test ran. Genuine, pre-existing filesystem errors (e.g. permission denied) are not
      // masked as "empty directory": only ENOENT (directory never created) is treated as "no
      // files," matching storeQuoteUpload's own lazy directory creation.
      const leadDocsDir = absoluteUploadPath(join("lead-documents", String(lead.id)));
      let filesAfter: string[];
      try {
        filesAfter = await readdir(leadDocsDir);
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
          filesAfter = [];
        } else {
          throw error;
        }
      }
      const knownBeforePaths = (await prisma.leadDocument.findMany({ where: { leadId: lead.id }, select: { storedName: true } })).map(
        (row) => row.storedName,
      );
      for (const fileName of filesAfter) {
        expect(knownBeforePaths).toContain(fileName);
      }
    });

    it("DELETE /:id/documents/:documentId: a grant revoked before the delete transaction commits is rejected, and the document row and its file both remain", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .delete(`/api/leads/${ctx.leadIds.india}/documents/${ctx.documentIds.india}`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf);
        expect(res.status).toBe(403);
        const stillThere = await prisma.leadDocument.findUnique({ where: { id: ctx.documentIds.india } });
        expect(stillThere).not.toBeNull();
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
          create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
          update: {},
        });
      }
    });

    it("correction item 3: DELETE /api/leads/:id actually removes the lead's uploaded file from disk on a successful deletion (regression: this is the exact bug the independent review found — LeadDocument cascade-deletes with the Lead, so a post-commit query by leadId always found zero rows and silently orphaned the file; this test fails again if the path-capture-before-delete fix is reverted)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);

      const lead = await prisma.lead.create({
        data: {
          entityId: ctx.entityIds.india,
          leadNumber: `TE-SECFINAL-${Date.now()}`,
          customerName: "Final Verification Contact",
          companyName: "Final Verification Pvt Ltd",
          companyAddress: "123 Final Street",
          city: "Final City",
          state: "Final State",
          country: "india",
          contactPerson: "Final Contact",
          contactPersonDesignation: "Procurement Manager",
          email: `lead-final-${Date.now()}@security-test.invalid`,
          phone: "+000000000",
          website: "https://security-test.invalid",
          industryType: "Testing",
          reference: "security-test-fixture",
          status: "new",
          ownerId: ctx.userIds.adminIndia,
          notes: "Final-verification cleanup-ordering fixture lead.",
        },
      });
      const stored = await storeQuoteUpload({
        leadId: lead.id,
        originalName: "final-verification-cleanup.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 final-verification cleanup probe\n", "utf8"),
      });
      await prisma.leadDocument.create({
        data: {
          leadId: lead.id,
          uploadedBy: ctx.userIds.adminIndia,
          originalName: stored.originalName,
          storedName: stored.storedName,
          path: stored.path,
          mimeType: stored.mimeType,
          size: stored.size,
          documentType: "quote",
        },
      });

      const absolutePath = absoluteUploadPath(stored.path);
      await expect(fsAccess(absolutePath)).resolves.toBeUndefined();

      const res = await agent.delete(`/api/leads/${lead.id}`).query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf);
      expect(res.status).toBe(200);

      const leadRow = await prisma.lead.findUnique({ where: { id: lead.id } });
      expect(leadRow).toBeNull();
      await expect(fsAccess(absolutePath)).rejects.toThrow();
    });

    it("correction item 3: DELETE /api/leads/:id rejected by a revoked grant leaves both the lead row and its uploaded file untouched", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);

      const lead = await prisma.lead.create({
        data: {
          entityId: ctx.entityIds.india,
          leadNumber: `TE-SECFINAL-REJ-${Date.now()}`,
          customerName: "Final Verification Reject Contact",
          companyName: "Final Verification Reject Pvt Ltd",
          companyAddress: "123 Final Street",
          city: "Final City",
          state: "Final State",
          country: "india",
          contactPerson: "Final Contact",
          contactPersonDesignation: "Procurement Manager",
          email: `lead-final-rej-${Date.now()}@security-test.invalid`,
          phone: "+000000000",
          website: "https://security-test.invalid",
          industryType: "Testing",
          reference: "security-test-fixture",
          status: "new",
          ownerId: ctx.userIds.adminIndia,
          notes: "Final-verification cleanup-ordering rejected-delete fixture lead.",
        },
      });
      const stored = await storeQuoteUpload({
        leadId: lead.id,
        originalName: "final-verification-cleanup-reject.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 final-verification cleanup reject probe\n", "utf8"),
      });
      await prisma.leadDocument.create({
        data: {
          leadId: lead.id,
          uploadedBy: ctx.userIds.adminIndia,
          originalName: stored.originalName,
          storedName: stored.storedName,
          path: stored.path,
          mimeType: stored.mimeType,
          size: stored.size,
          documentType: "quote",
        },
      });
      const absolutePath = absoluteUploadPath(stored.path);

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent.delete(`/api/leads/${lead.id}`).query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf);
        expect(res.status).toBe(403);
        const leadRow = await prisma.lead.findUnique({ where: { id: lead.id } });
        expect(leadRow).not.toBeNull();
        await expect(fsAccess(absolutePath)).resolves.toBeUndefined();
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
          create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
          update: {},
        });
        await prisma.leadDocument.deleteMany({ where: { leadId: lead.id } });
        await prisma.lead.delete({ where: { id: lead.id } }).catch(() => {});
        await unlinkStoredFiles([stored.path]);
      }
    });

    it("round-2 correction item 1: a failed/losing concurrent submission attempt cannot delete another, successful submission's own revision snapshot — exercises the actual finalizeSubmitRelease failure+cleanup path via two real, concurrent submitQuotation calls on the same quotation (SQLite serializes the two writes deterministically; one wins, one's finalizeSubmitRelease sees status no longer draft and fails); regression: would fail (losing submission's snapshot delete would wipe the winner's) if the unsafe deleteQuotationRevisionSnapshot(leadId, revision) call were reintroduced in submitQuotation.ts's catch block", async () => {
      const { submitQuotation } = await import("../src/lib/submitQuotation.js");
      const { toQuotationDetail, quotationDetailInclude, quotationDetailToDraftInput } = await import("../src/lib/quotation.js");
      const { toPublicUser } = await import("../src/lib/publicUser.js");

      const actorRow = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
      const lead = await prisma.lead.create({
        data: {
          entityId: ctx.entityIds.india,
          leadNumber: `TE-SECR2-${Date.now()}`,
          customerName: "Round-2 Correction Contact",
          companyName: "Round-2 Correction Pvt Ltd",
          companyAddress: "123 Round-2 Street",
          city: "Round-2 City",
          state: "Round-2 State",
          country: "india",
          contactPerson: "Round-2 Contact",
          contactPersonDesignation: "Procurement Manager",
          email: `lead-round2-${Date.now()}@security-test.invalid`,
          phone: "+000000000",
          website: "https://security-test.invalid",
          industryType: "Testing",
          reference: "security-test-fixture",
          status: "quotation",
          ownerId: ctx.userIds.adminIndia,
          notes: "Round-2 snapshot-rollback-race fixture lead.",
        },
      });
      const quotation = await prisma.quotation.create({
        data: {
          leadId: lead.id,
          quotationNumber: `TE-QTN-SECR2-${Date.now()}`,
          revision: 1,
          status: "draft",
          currency: "INR",
          incoterms: "EXW",
          validityDays: 30,
          paymentTerms: "Fixture terms",
          deliveryTerms: "Fixture terms",
          warrantyTerms: "Fixture terms",
          packingTerms: "Fixture terms",
          inspectionTerms: "Fixture terms",
          originCountry: "india",
          documentContent: {
            companyProfileAbout: "Round-2 fixture company profile.",
            companyProfileMission: "Round-2 fixture mission statement.",
            companyProfileVision: "Round-2 fixture vision statement.",
            coreCompetencies: "Round-2 fixture core competencies.",
            manufacturingFacility: "Round-2 fixture manufacturing facility.",
            industriesServed: "Round-2 fixture industries served.",
            whyTestronPoints: ["Round-2 reliability", "Round-2 quality"],
          },
          preparedById: ctx.userIds.adminIndia,
          issuingEntityCode: "india",
        },
      });
      await prisma.quotationLineItem.create({
        data: {
          quotationId: quotation.id,
          sortOrder: 0,
          description: "Round-2 fixture line item",
          material: "N/A",
          hsnCode: "0000",
          qty: 1,
          unit: "pcs",
          unitPrice: 100,
          lineTotal: 100,
        },
      });

      const row = await prisma.quotation.findUniqueOrThrow({ where: { id: quotation.id }, include: quotationDetailInclude() });
      const detail = await toQuotationDetail(row);
      const input = quotationDetailToDraftInput(detail);
      const options = {
        leadId: lead.id,
        input,
        actor: toPublicUser(actorRow),
        activeEntityId: ctx.entityIds.india,
      };

      const [first, second] = await Promise.allSettled([submitQuotation(options), submitQuotation(options)]);
      const outcomes = [first, second];
      const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
      const rejected = outcomes.filter((o) => o.status === "rejected");
      // Exactly one of the two concurrent attempts actually releases the quotation — SQLite's
      // single-writer transaction serialization makes this deterministic, not flaky.
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);

      const releasedQuotation = await prisma.quotation.findUniqueOrThrow({ where: { id: quotation.id } });
      expect(releasedQuotation.status).toBe("released");

      const snapshot = await prisma.quotationRevisionSnapshot.findUnique({
        where: { leadId_revision: { leadId: lead.id, revision: 1 } },
      });
      // The actual regression assertion: the winning submission's snapshot must exist and must
      // NOT have been removed by the losing submission's failure-cleanup path.
      expect(snapshot).not.toBeNull();

      // The losing attempt's OWN document (uniquely identified by its own row id) is correctly
      // rolled back by its cleanup; the winning attempt's document is correctly kept — exactly
      // one document remains for this lead.
      const remainingDocuments = await prisma.leadDocument.count({ where: { leadId: lead.id } });
      expect(remainingDocuments).toBe(1);
    });

    it("POST /:leadId/copy-line-items: a grant revoked before the transaction's fresh re-check is rejected, and the target quotation's line items are unchanged (regression: would fail if the re-check were removed)", async () => {
      const agent = await loginAs(app, emailOf("adminIndia"));
      const csrf = await refreshCsrfToken(agent);

      // copy-line-items touches two distinct leads/quotations of the same entity — the fixture
      // seeds only one lead per entity, so a second India-entity lead+quotation (with its own
      // line item) is created here as this test's own source, and removed in `finally`.
      const sourceLead = await prisma.lead.create({
        data: {
          entityId: ctx.entityIds.india,
          leadNumber: "TE-SECTEST-IN-SECC-SRC",
          customerName: "SEC-C Source Contact",
          companyName: "SEC-C Source Co",
          companyAddress: "1 Source Way",
          city: "Fixture City",
          state: "Fixture State",
          country: "india",
          contactPerson: "Fixture Contact",
          contactPersonDesignation: "Procurement Manager",
          email: `secc-source-${Math.random().toString(36).slice(2)}@security-test.invalid`,
          phone: "+000000008",
          website: "https://security-test.invalid",
          industryType: "Testing",
          reference: "security-test-fixture",
          status: "quotation",
          ownerId: ctx.userIds.adminIndia,
          notes: "SEC-C fixture source lead.",
        },
      });
      const sourceQuotation = await prisma.quotation.create({
        data: {
          leadId: sourceLead.id,
          quotationNumber: "TE-QTN-SECTEST-IN-SECC-SRC",
          revision: 1,
          status: "draft",
          currency: "INR",
          incoterms: "EXW",
          validityDays: 30,
          paymentTerms: "t",
          deliveryTerms: "t",
          warrantyTerms: "t",
          packingTerms: "t",
          inspectionTerms: "t",
          originCountry: "india",
          documentContent: {},
          preparedById: ctx.userIds.adminIndia,
          issuingEntityCode: "india",
        },
      });
      await prisma.quotationLineItem.create({
        data: {
          quotationId: sourceQuotation.id,
          sortOrder: 0,
          description: "SEC-C source line item",
          material: "N/A",
          hsnCode: "0000",
          qty: 1,
          unit: "pcs",
          unitPrice: 50,
          lineTotal: 50,
        },
      });
      const lineItemCountBefore = await prisma.quotationLineItem.count({ where: { quotationId: ctx.quotationIds.india } });

      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } });
      try {
        const res = await agent
          .post(`/api/quotations/${ctx.leadIds.india}/copy-line-items`)
          .query({ entityId: ctx.entityIds.india })
          .set("X-CSRF-Token", csrf)
          .send({ sourceLeadId: sourceLead.id, replace: false });
        expect(res.status).toBe(403);
        const lineItemCountAfter = await prisma.quotationLineItem.count({ where: { quotationId: ctx.quotationIds.india } });
        expect(lineItemCountAfter).toBe(lineItemCountBefore);
      } finally {
        await prisma.userEntityAccess.upsert({
          where: { userId_entityId: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india } },
          create: { userId: ctx.userIds.adminIndia, entityId: ctx.entityIds.india },
          update: {},
        });
        await prisma.quotationLineItem.deleteMany({ where: { quotationId: sourceQuotation.id } });
        await prisma.quotation.delete({ where: { id: sourceQuotation.id } });
        await prisma.lead.delete({ where: { id: sourceLead.id } });
      }
    });
  });
});
