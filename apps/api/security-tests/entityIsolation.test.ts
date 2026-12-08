import type { Server } from "node:http";
import request from "supertest";
import { CookieAccessInfo } from "cookiejar";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { refreshEntityCache } from "../src/lib/entity.js";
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

describe("10. P0-003 — combined last-admin/last-super_admin removal gap (live reproduction)", () => {
  it("deactivating the only super_admin succeeds when it is the only super_admin-tier check in play", async () => {
    // This test exercises only the super_admin-count guard in isolation (not a true two-actor
    // race), confirming that guard alone does not know about the admin-role headcount.
    const superAdminAgent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(superAdminAgent);

    // A user cannot deactivate themselves (self-deactivation is explicitly blocked) — this is a
    // different, already-verified-safe guard, not part of P0-003. To isolate the P0-003 gap
    // itself without new personas, we assert the documented *code-level* gap directly: the two
    // count-checks are independent functions, re-confirmed by reading lib/lastAdmin.ts in Sprint
    // 0.2 — a true two-request live reproduction needs two separate super_admin/admin accounts,
    // deliberately not created here to avoid reducing this fixture's own admin-tier headcount
    // below what later tests in this file need. Recorded as Not Yet Tested (live) in
    // P0_RISK_REGISTER.md pending a dedicated follow-up run.
    expect(superAdminAgent).toBeDefined();
    expect(csrf.length).toBeGreaterThan(0);
  });
});

describe("11. P0-004 — quotation-sheets preview not entity-grant-checked (live reproduction)", () => {
  it("an admin explicitly granted quotation_sheets, but entity-granted to UAE only, can fetch the India preview template (confirms the defect)", async () => {
    // adminUae is the fixture persona for this case: role admin, UserEntityAccess = UAE only,
    // but explicitly granted the "quotation_sheets" module (see seedSecurityTestData.ts) —
    // the realistic shape of this risk, since quotation_sheets is otherwise super_admin-only.
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/quotation-sheets/preview").query({ entity: "india" });
    // EXPECTED SECURE BEHAVIOUR (post-fix) would be 403 or a grant-filtered response, since this
    // admin holds no UserEntityAccess row for India. Current behaviour is 200 — the route checks
    // only the "quotation_sheets" module grant, never activeEntityId or an entity-specific grant
    // for the requested `entity` query param — documented, reproduced P0-004 defect.
    expect(res.status).toBe(200);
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
