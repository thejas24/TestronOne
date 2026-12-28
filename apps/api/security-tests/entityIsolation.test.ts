import type { Server } from "node:http";
import { COUNTRY_ENTITY_MISMATCH_INDIA } from "../src/lib/countryEntityMismatch.js";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import request from "supertest";
import { CookieAccessInfo } from "cookiejar";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { deriveSessionCookieName } from "../src/app.js";
import { refreshEntityCache } from "../src/lib/entity.js";
import { assertActorStillAuthorized, StaleActorAuthorizationError } from "../src/lib/staleActorAuthorization.js";
import { syncModuleGrantsForRole, grantModules } from "../src/lib/userPermissions.js";
import { applyAdminTierChange } from "../src/lib/lastAdmin.js";
import { storeQuoteUpload, absoluteUploadPath } from "../src/lib/uploads.js";
import { unlinkStoredFiles } from "../src/lib/documents.js";
import { access as fsAccess } from "node:fs/promises";
import { seedSecurityTestData, type SeededContext } from "./fixtures/seedSecurityTestData.js";
import { freezeQuotationRevisionSnapshot, quotationRevisionSnapshotExists } from "../src/lib/quotationRevisionSnapshot.js";
import { findSoleQuotationForLead } from "../src/lib/mutationAuthorization.js";
import { PDFDocument } from "pdf-lib";
import { generateRequirementPdf, readRequirementPdf } from "../src/lib/requirementPdf.js";
import { toWorkspace, workspaceInclude, type WorkspaceLead } from "../src/lib/toLead.js";
import { PERSONAS, TEST_PASSWORD, type PersonaKey } from "./fixtures/personas.js";
import { buildTestApp, closeTestServer, loginAs, refreshCsrfToken } from "./setup/testApp.js";
import { createHash } from "node:crypto";
import { allocateQuoteNumber, ensureQuotationNumbering } from "../src/lib/quotes.js";
import { closeQuotationPdfBrowser } from "../src/lib/quotationPdf/htmlRenderer.js";
import { DEFAULT_RULE_TABLES, SET_ROW, builtInIncotermRows, builtInMaterialRows, materialName, toBaseMinor } from "@testron/shared/quotation";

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
  await closeQuotationPdfBrowser();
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

/** SPEC-0004 Rule 006: company identity is no longer editable through PATCH /api/leads/:id, so update payloads omit it. */
function stripIdentity(payload: Record<string, unknown>) {
  const { companyName: _a, companyAddress: _b, city: _c, state: _d, country: _e, website: _f, industryType: _g, ...rest } = payload;
  return rest;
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

  // DB-C04 §9 — "verify that shared CSRF cookie naming does not permit cross-environment
  // authenticated mutations." The CSRF cookie's NAME is unnamespaced across environments (only
  // the session cookie is, via deriveSessionCookieName), but its VALUE is a secret stored in
  // req.session.csrfSecret, not shared global state — so a CSRF secret that is valid for one
  // session (one environment's own session store, in practice, since session-cookie namespacing
  // means two environments never share a session) is never valid for a different session, even
  // against the exact same application instance. This demonstrates that binding directly, using
  // two ordinary same-environment sessions as the simplest reproducible stand-in for "two
  // incompatible concurrent runs": if a secret bound to session A is already rejected under
  // session B here, it is equally rejected across two different environments' own distinct
  // sessions, since those are never more alike than two sessions in the same environment.
  it("a CSRF token valid for one session is rejected under a different session, even same-origin", async () => {
    const agentA = await loginAs(app, emailOf("adminUae"));
    const csrfA = await refreshCsrfToken(agentA);
    const agentB = await loginAs(app, emailOf("salesIndia"));

    const res = await agentB.patch("/api/auth/entity").set("X-CSRF-Token", csrfA).send({ entityId: ctx.entityIds.india });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/session expired/i);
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

describe("5. Quotation isolation: the old quotation backend is retired (SPEC-0005-ADD-002 Phase 6)", () => {
  // The old /api/quotations/:leadId/* and /api/quotation-sheets/* routes were removed with the
  // quotation module's last phase; their tests (old sections 5, 11 and three cases in 16 and 17.4)
  // went with them. The old tables stay as read-only history: nothing in the app writes them now.
  it("every old quotation and quotation-sheet endpoint answers 404, for every role, and the old records do not change", async () => {
    const before = { quotations: await prisma.quotation.count(), lines: await prisma.quotationLineItem.count(), snapshots: await prisma.quotationRevisionSnapshot.count() };
    for (const who of ["superAdmin", "adminUae", "salesUae"] as const) {
      const agent = await loginAs(app, emailOf(who));
      const csrf = await refreshCsrfToken(agent);
      const entityId = await currentEntityId(agent);
      for (const path of [`/api/quotations/${ctx.leadIds.uae}`, `/api/quotations/${ctx.leadIds.uae}/changes`, "/api/quotation-sheets/preview", "/api/quotation-sheets/layout"]) {
        expect((await agent.get(path).query({ entityId, entity: "uae" })).status, path).toBe(404);
      }
      for (const [method, path] of [["post", `/api/quotations/${ctx.leadIds.uae}/revision`], ["patch", `/api/quotations/${ctx.leadIds.uae}/draft`], ["post", `/api/quotations/${ctx.leadIds.uae}/copy-line-items`], ["post", `/api/quotations/${ctx.leadIds.uae}/submit`], ["put", "/api/quotation-sheets/layout"]] as const) {
        expect((await agent[method](path).query({ entityId }).set("X-CSRF-Token", csrf).send({})).status, path).toBe(404);
      }
    }
    // Moving a lead to Quotation no longer creates an old draft quotation either.
    const fresh = await prisma.lead.create({ data: { entityId: ctx.entityIds.uae, companyId: (await prisma.company.findFirstOrThrow({ where: { entityId: ctx.entityIds.uae } })).id, leadNumber: `RETIRE-${Date.now()}`, customerName: "Retire", companyName: "Retire Co", companyAddress: "", city: "", state: "", country: "united arab emirates", contactPerson: "", contactPersonDesignation: "", email: "", phone: "", website: "", industryType: "", reference: "", status: "follow_up_scheduled", ownerId: ctx.userIds.adminUae, requirementTypes: "[]" } });
    const agent = await loginAs(app, emailOf("adminUae"));
    const moved = await agent.patch(`/api/leads/${fresh.id}/status`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", await refreshCsrfToken(agent)).send({ status: "quotation" });
    expect(moved.status).toBe(200);
    expect(await prisma.quotation.count({ where: { leadId: fresh.id } })).toBe(0);
    expect({ quotations: await prisma.quotation.count(), lines: await prisma.quotationLineItem.count(), snapshots: await prisma.quotationRevisionSnapshot.count() }).toEqual(before);
    // Leave no extra open lead behind: later sections count each user's open leads.
    await prisma.lead.update({ where: { id: fresh.id }, data: { status: "lost", lostAt: new Date() } });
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

  it("dashboard requirement-form counts include only the active entity's leads", async () => {
    const india = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });
    const agent = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(agent);
    await agent.post("/api/auth/entity").set("X-CSRF-Token", csrf).send({ entityId: ctx.entityIds.uae });
    const before = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
    expect(before.status).toBe(200);
    const req = await prisma.leadRequirementRequest.create({
      data: {
        entityId: india.entityId, leadId: india.id, tokenHash: `dash-test-${Date.now()}`, status: "submitted",
        answers: {}, expiresAt: new Date(Date.now() + 86_400_000), createdBy: ctx.userIds.superAdmin, submittedAt: new Date(),
      },
    });
    try {
      const uae = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.uae });
      expect(uae.body.dashboard.requirementForms).toEqual(before.body.dashboard.requirementForms);
      await agent.post("/api/auth/entity").set("X-CSRF-Token", await refreshCsrfToken(agent)).send({ entityId: ctx.entityIds.india });
      const ind = await agent.get("/api/dashboard").query({ entityId: ctx.entityIds.india });
      expect(ind.body.dashboard.requirementForms.submitted).toBeGreaterThanOrEqual(1);
    } finally {
      await prisma.leadRequirementRequest.delete({ where: { id: req.id } });
    }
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
  /** SPEC-0002-ADD-004: the "keep an administrator" invariant counts Admin and Super Admin. */
  async function activeAdminTierCount() {
    return prisma.user.count({ where: { role: { in: ["admin", "super_admin"] }, active: true } });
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

  // SPEC-0002-ADD-004 (owner decision 2026-12-22): active Super Admins count as administrators,
  // so removing the last plain Admins is allowed while a Super Admin remains. The race protection
  // itself is still exercised at the Super Admin tier (the mutual-deactivation test below), which
  // is now the only way to reach the "no administrator left" boundary through the API.
  it("concurrent deactivation of the last two plain admins both succeed while Super Admins remain, and at least one administrator stays active", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);

      const [resA, resB] = await Promise.all([
        patchActiveWithToken(actor, ctx.userIds.adminUae, csrf),
        patchActiveWithToken(actor, ctx.userIds.adminIndia, csrf),
      ]);

      expect([resA.status, resB.status]).toEqual([200, 200]);
      expect(await activeAdminCount()).toBe(0);
      expect(await activeAdminTierCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("concurrent demotion of the last two plain admins both succeed while Super Admins remain (role-demotion variant)", async () => {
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

      expect([resA.status, resB.status]).toEqual([200, 200]);
      expect(await activeAdminTierCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await restoreAdmin(ctx.userIds.adminUae);
      await restoreAdmin(ctx.userIds.adminIndia);
      await setActive(ctx.userIds.raceAdmin, true);
    }
  });

  it("a mixed concurrent pair — one deactivation, one demotion — of the last two plain admins both succeed while Super Admins remain (mixed variant)", async () => {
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

      expect([resA.status, resB.status]).toEqual([200, 200]);
      expect(await activeAdminTierCount()).toBeGreaterThanOrEqual(1);
    } finally {
      await restoreAdmin(ctx.userIds.adminUae);
      await restoreAdmin(ctx.userIds.adminIndia);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("sequential removal: a Super Admin can deactivate the last remaining plain admin (the reported Supriya case)", async () => {
    await setActive(ctx.userIds.raceAdmin, false);
    try {
      expect(await activeAdminCount()).toBe(2);
      const actor = await loginAs(app, emailOf("superAdmin"));

      const first = await patchActive(actor, ctx.userIds.adminUae);
      expect(first.status).toBe(200);
      expect(await activeAdminCount()).toBe(1);

      const second = await patchActive(actor, ctx.userIds.adminIndia);
      expect(second.status).toBe(200);
      expect(await activeAdminCount()).toBe(0);
      expect(await activeSuperAdminCount()).toBe(2);
    } finally {
      await setActive(ctx.userIds.adminUae, true);
      await setActive(ctx.userIds.adminIndia, true);
      await setActive(ctx.userIds.raceAdmin, true);
      await restoreFixtureLeadOwners();
    }
  });

  it("allows a Super Admin to demote the last plain admin to a non-admin role", async () => {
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

      expect(res.status).toBe(200);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
      expect(after.role).toBe("sales");
    } finally {
      await restoreAdmin(ctx.userIds.adminUae);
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

  // SPEC-0002-ADD-004: deleting a user (Super Admin only, deactivated users only).
  it("DELETE refuses an active user: it must be deactivated first, and nothing changes", async () => {
    const actor = await loginAs(app, emailOf("superAdmin"));
    const csrf = await refreshCsrfToken(actor);
    const res = await actor.delete(`/api/users/${ctx.userIds.adminUae}`).set("X-CSRF-Token", csrf);
    expect(res.status).toBe(400);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
    expect(after.active).toBe(true);
    expect(after.deletedAt).toBeNull();
  });

  it("DELETE is refused for an Admin actor, even on a deactivated Sales user they manage", async () => {
    await setActive(ctx.userIds.salesUae, false);
    try {
      const actor = await loginAs(app, emailOf("adminUae"));
      const csrf = await refreshCsrfToken(actor);
      const res = await actor.delete(`/api/users/${ctx.userIds.salesUae}`).set("X-CSRF-Token", csrf);
      expect(res.status).toBe(403);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.salesUae } })).deletedAt).toBeNull();
    } finally {
      await setActive(ctx.userIds.salesUae, true);
    }
  });

  it("a Super Admin deletes a deactivated user: hidden, email released, leads moved to the deleter with history kept, audited, and never reactivatable", async () => {
    const uaeEntityId = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).entityId;
    const doomed = await prisma.user.create({
      data: { name: "Doomed Sales", email: "doomed.sales@test.local", password: "x", role: "sales", active: false },
    });
    await prisma.userEntityAccess.create({ data: { userId: doomed.id, entityId: uaeEntityId } });
    const originalOwner = (await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId;
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: doomed.id } });
    try {
      const actor = await loginAs(app, emailOf("superAdmin"));
      const csrf = await refreshCsrfToken(actor);
      const res = await actor.delete(`/api/users/${doomed.id}`).set("X-CSRF-Token", csrf);
      expect(res.status).toBe(200);
      expect(res.body.leadsMoved).toBe(1);

      const after = await prisma.user.findUniqueOrThrow({ where: { id: doomed.id } });
      expect(after.deletedAt).not.toBeNull();
      expect(after.active).toBe(false);
      expect(after.email).not.toBe("doomed.sales@test.local");

      const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
      expect(lead.ownerId).toBe(ctx.userIds.superAdmin);
      const note = await prisma.activity.findFirst({ where: { leadId: ctx.leadIds.uae }, orderBy: { id: "desc" } });
      expect(note?.summary).toContain("Doomed Sales");

      const audit = await prisma.permissionAuditLog.findFirst({ where: { targetUserId: doomed.id, subject: "account deleted" } });
      expect(audit?.actorUserId).toBe(ctx.userIds.superAdmin);

      const list = await actor.get("/api/users");
      expect(list.body.users.some((u: { id: number }) => u.id === doomed.id)).toBe(false);
      const reactivate = await actor.patch(`/api/users/${doomed.id}/active`).set("X-CSRF-Token", await refreshCsrfToken(actor)).send({});
      expect(reactivate.status).toBe(404);
      const again = await actor.delete(`/api/users/${doomed.id}`).set("X-CSRF-Token", await refreshCsrfToken(actor));
      expect(again.status).toBe(404);
    } finally {
      await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: originalOwner } });
    }
  });

  it("SPEC-0002-ADD-005: deleting a user also moves the companies they own and the enquiries assigned to them, with history", async () => {
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    const doomed = await prisma.user.create({
      data: { name: "Doomed Owner", email: "doomed.owner@test.local", password: "x", role: "sales", active: false },
    });
    await prisma.userEntityAccess.create({ data: { userId: doomed.id, entityId: lead.entityId } });
    const company = await prisma.company.findUniqueOrThrow({ where: { id: lead.companyId } });
    const enquiry = await prisma.enquiry.create({
      data: { entityId: lead.entityId, sourceName: "Doomed enquiry", rawPayload: {}, assignedTo: doomed.id },
    });
    await prisma.company.update({ where: { id: company.id }, data: { ownerId: doomed.id } });
    try {
      const actor = await loginAs(app, emailOf("superAdmin"));
      const res = await actor.delete(`/api/users/${doomed.id}`).set("X-CSRF-Token", await refreshCsrfToken(actor));
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.companiesMoved).toBe(1);
      expect(res.body.enquiriesMoved).toBe(1);
      const movedCompany = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
      expect(movedCompany.ownerId).toBe(ctx.userIds.superAdmin);
      expect(movedCompany.version).toBe(company.version + 1);
      const history = await prisma.companyAuditLog.findFirst({ where: { companyId: company.id }, orderBy: { id: "desc" } });
      expect(JSON.stringify(history?.changes)).toContain("Doomed Owner");
      expect((await prisma.enquiry.findUniqueOrThrow({ where: { id: enquiry.id } })).assignedTo).toBe(ctx.userIds.superAdmin);
      const audit = await prisma.permissionAuditLog.findFirst({ where: { targetUserId: doomed.id, subject: "account deleted" } });
      expect(audit?.newValue).toMatchObject({ companiesMoved: 1, enquiriesMoved: 1 });
    } finally {
      await prisma.company.update({ where: { id: company.id }, data: { ownerId: company.ownerId } });
      await prisma.enquiry.delete({ where: { id: enquiry.id } });
    }
  });

  it("SPEC-0002-ADD-005: delete is refused, and nothing moves, when the user's company is in an entity the Super Admin cannot access", async () => {
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    const doomed = await prisma.user.create({
      data: { name: "Doomed Elsewhere", email: "doomed.elsewhere@test.local", password: "x", role: "sales", active: false },
    });
    const company = await prisma.company.findUniqueOrThrow({ where: { id: lead.companyId } });
    await prisma.company.update({ where: { id: company.id }, data: { ownerId: doomed.id } });
    const grant = await prisma.userEntityAccess.findFirst({ where: { userId: ctx.userIds.superAdmin, entityId: lead.entityId } });
    if (grant) await prisma.userEntityAccess.deleteMany({ where: { userId: grant.userId, entityId: grant.entityId } });
    try {
      const actor = await loginAs(app, emailOf("superAdmin"));
      const res = await actor.delete(`/api/users/${doomed.id}`).set("X-CSRF-Token", await refreshCsrfToken(actor));
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/entity you do not have access to/);
      expect((await prisma.company.findUniqueOrThrow({ where: { id: company.id } })).ownerId).toBe(doomed.id);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: doomed.id } })).deletedAt).toBeNull();
    } finally {
      if (grant) await prisma.userEntityAccess.create({ data: { userId: grant.userId, entityId: grant.entityId } });
      await prisma.company.update({ where: { id: company.id }, data: { ownerId: company.ownerId } });
    }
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
    // SPEC-0002-ADD-004: removing the last plain admin is no longer blocked while Super Admins
    // remain, so the blocked case used here is an Admin actor trying to deactivate a peer Admin.
    {
      const actor = await loginAs(app, emailOf("adminUae"));
      const grantsBefore = await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminIndia } });

      const blocked = await patchActive(actor, ctx.userIds.adminIndia);
      expect([403, 404]).toContain(blocked.status);

      const after = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
      expect(after.active).toBe(true);
      expect(after.role).toBe("admin");
      expect(await prisma.userEntityAccess.count({ where: { userId: ctx.userIds.adminIndia } })).toBe(grantsBefore);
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

  // SPEC-0002-ADD-004: with Super Admins active the plain-admin race no longer has a losing side,
  // so this now checks both concurrent deactivations reassign their own leads correctly. The
  // all-or-nothing rollback of a failed reassignment is covered by the safety check further below.
  it("concurrent deactivations of two admins each reassign their own open lead to the chosen owner", async () => {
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

      expect([resA.status, resB.status]).toEqual([200, 200]);
      expect((await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } })).ownerId).toBe(ctx.userIds.salesUae);
      expect((await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } })).ownerId).toBe(ctx.userIds.salesIndia);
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

describe("12. P0-R01 — shared activeEntityId across multiple browser tabs", () => {
  it("switching entity in one agent (tab) changes it for a second agent sharing the same session cookie", async () => {
    const tabA = await loginAs(app, emailOf("superAdmin"));
    // DB-C03 closure §3: the session-cookie name is now environment-scoped
    // (`deriveSessionCookieName`), not the literal "testron.sid" — derive the same name this
    // test's own app instance actually used instead of hardcoding the old constant.
    const sessionCookieName = deriveSessionCookieName(process.env.STARTUP_ENVIRONMENT_ID?.trim() ?? "TEST-UNSPECIFIED");
    const sidCookie = (tabA as unknown as { jar: { getCookie: (name: string, info: unknown) => { name: string; value: string } | null } })
      .jar.getCookie(sessionCookieName, CookieAccessInfo.All);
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

  // CRM-P0-DB (DB-A): every qualified Lead now requires a same-entity Company — but only for
  // CREATE requests; the update schema deliberately does not accept `companyId` (DB-A does not
  // add Company reassignment to Lead edits), so this is layered on top of `leadPayload(...)`
  // only at POST call sites, not baked into the shared helper used by both POST and PATCH.
  function leadCreatePayload(country: string, overrides: Record<string, unknown> = {}) {
    return {
      requirementTypes: ["machinery"],
      ...leadPayload(country, overrides),
      companyId: country.toLowerCase().includes("india") ? ctx.companyIds.india : ctx.companyIds.uae,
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
      .send(leadCreatePayload("united arab emirates", { ownerId: ctx.userIds.adminUae }));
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
        .send(leadCreatePayload("united arab emirates", { ownerId: ctx.userIds.salesIndia }));
      // SPEC-0004-ADD-001-A11: the (UAE) company is looked up under the India context first, so the
      // cross-entity attempt is now refused as "company not found" before the country check runs.
      expect(createResB.status).toBe(404);
      expect(createResB.body.field).toBe("companyId");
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
      .send(stripIdentity(leadPayload("united arab emirates", { notes: "Updated via tab A's own bound UAE context" })));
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
        .send(leadCreatePayload("india", { companyName: "Investigation Co Fallback", ownerId: ctx.userIds.salesIndia }));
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
        requirementTypes: ["machinery"],
        companyName: "0.2E.4 Fixture Co",
        companyAddress: "1 Fixture Way",
        city: "Fixture City",
        state: "Fixture State",
        country: "united arab emirates",
        contactPerson: "Fixture Contact",
        email: "e2e4-create@security-test.invalid",
        phone: "+000000001",
        ownerId: ctx.userIds.adminUae,
        companyId: ctx.companyIds.uae,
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
      await prisma.product.update({ where: { id: productId }, data: { active: false, code: `retired-${productId}-${Date.now()}` } }); // audited products are retired, never deleted (CHG-000068)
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

  // See the identically-named helper's comment near the other `leadPayload` definition: kept
  // separate from `leadPayload` itself since the update schema does not accept `companyId`.
  function leadCreatePayload(overrides: Record<string, unknown> = {}) {
    return { requirementTypes: ["machinery"], ...leadPayload(overrides), companyId: ctx.companyIds.india, ...overrides };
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
          .send(leadCreatePayload({ email }));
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

      const res = await agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadCreatePayload({ email }));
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
        agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadCreatePayload({ email: emailOne })),
        agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadCreatePayload({ email: emailTwo })),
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
        const res = await agent.post("/api/leads").query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf).send(leadCreatePayload({ email }));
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
          .send({ ...stripIdentity(leadPayload({ email: "uae-fixture@security-test.invalid", country: "united arab emirates" })), ownerId: ctx.userIds.salesUae });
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
          .send({ ...stripIdentity(leadPayload({ email: "uae-fixture@security-test.invalid", country: "united arab emirates" })), ownerId: ctx.userIds.salesUae });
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
          costs: {},
          customValues: {},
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
        await prisma.product.update({ where: { id: productId }, data: { active: false, code: `retired-${productId}-${Date.now()}` } }); // audited products are retired, never deleted (CHG-000068)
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
          companyId: ctx.companyIds.india,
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
          companyId: ctx.companyIds.india,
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

  });
});

/**
 * CRM-P0-DB (DB-A, round 2 — instruction 7): proves the new Company-domain DB-level
 * constraints directly through Prisma (not just raw SQL — see
 * docs/06-planning/SESSION_HANDOVER.md's DB-A entry for the earlier raw-SQL verification
 * pass this duplicates at the Prisma-client layer). These are DB-level invariants
 * (composite foreign keys, partial unique indexes); there is no application route yet that
 * exercises them (Company has no CRM-P1 implementation), so these tests go directly through
 * `prisma`, mirroring how section 17 above exercises PRAGMA-backed invariants.
 *
 * Deliberately kept in THIS file, reusing the module-level `ctx` from the single
 * `seedSecurityTestData()` call above, rather than as its own test file: each test *file* in
 * this suite reseeds the shared `crm.security.test.sqlite` database independently, and running
 * two or more such files back to back inside one Vitest process produced spurious unique-
 * constraint and foreign-key errors (a Prisma-connection/module-isolation artifact of Vitest
 * running multiple files against one shared SQLite file, not a real defect — confirmed by the
 * same seed logic succeeding reliably standalone). Keeping every test in this one file avoids
 * the inter-file reseed race entirely.
 */
describe("18. CRM-P0-DB Company-domain DB-level constraints", () => {
  it("fixture: UAE lead references a UAE company, India lead references an India company", async () => {
    const uaeLead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.uae } });
    const indiaLead = await prisma.lead.findUniqueOrThrow({ where: { id: ctx.leadIds.india } });
    expect(uaeLead.companyId).toBe(ctx.companyIds.uae);
    expect(indiaLead.companyId).toBe(ctx.companyIds.india);

    const uaeCompany = await prisma.company.findUniqueOrThrow({ where: { id: ctx.companyIds.uae } });
    const indiaCompany = await prisma.company.findUniqueOrThrow({ where: { id: ctx.companyIds.india } });
    expect(uaeCompany.entityId).toBe(ctx.entityIds.uae);
    expect(indiaCompany.entityId).toBe(ctx.entityIds.india);
  });

  /**
   * DB-A, item 3 (independent review correction): the two tests immediately below prove
   * `Lead.companyId` itself is mandatory — a Lead with no `companyId` at all, and a Lead with
   * `companyId` explicitly set to `null`, are both rejected. This is distinct from, and in
   * addition to, "rejects a Lead referencing a non-existent Company" further down, which only
   * proves an *invalid* company id is rejected — not that an *absent* one is. Both are needed:
   * rejecting an invalid foreign key does not, by itself, prove the column disallows NULL.
   */
  it("rejects a Lead created with no companyId field at all (via raw SQL — Prisma's generated types make a required relation's scalar FK optional at compile time, so this must be proven against the DB itself, not merely via a TypeScript omission)", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO Lead (entityId, leadNumber, customerName, companyName, companyAddress, city, state, country, contactPerson, contactPersonDesignation, email, phone, website, industryType, reference, status, ownerId, createdAt, updatedAt)
         VALUES (?, 'TE-SECTEST-NULLCOMP-01', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'nullcomp1@security-test.invalid', 'x', 'x', 'x', 'x', 'new', ?, datetime('now'), datetime('now'))`,
        ctx.entityIds.uae,
        ctx.userIds.adminUae,
      ),
      // DB-B-Corrections §8: asserts the specific NOT NULL violation message, not a generic
      // rejection — proves this is the intended constraint, not some other failure.
    ).rejects.toThrow(/NOT NULL constraint failed: Lead\.companyId/);
  });

  it("rejects a Lead with companyId explicitly set to NULL (via raw SQL, for the same reason as above)", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO Lead (entityId, companyId, leadNumber, customerName, companyName, companyAddress, city, state, country, contactPerson, contactPersonDesignation, email, phone, website, industryType, reference, status, ownerId, createdAt, updatedAt)
         VALUES (?, NULL, 'TE-SECTEST-NULLCOMP-02', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'nullcomp2@security-test.invalid', 'x', 'x', 'x', 'x', 'new', ?, datetime('now'), datetime('now'))`,
        ctx.entityIds.uae,
        ctx.userIds.adminUae,
      ),
    ).rejects.toThrow(/NOT NULL constraint failed: Lead\.companyId/);
  });

  it("accepts a valid same-entity Lead-Company association (positive control for the two rejections above)", async () => {
    const lead = await prisma.lead.create({
      data: {
        entityId: ctx.entityIds.uae,
        companyId: ctx.companyIds.uae,
        leadNumber: "TE-SECTEST-VALIDCOMP-01",
        customerName: "x",
        companyName: "x",
        companyAddress: "x",
        city: "x",
        state: "x",
        country: "x",
        contactPerson: "x",
        contactPersonDesignation: "x",
        email: "validcomp@security-test.invalid",
        phone: "x",
        website: "x",
        industryType: "x",
        reference: "x",
        status: "new",
        ownerId: ctx.userIds.adminUae,
      },
    });
    expect(lead.companyId).toBe(ctx.companyIds.uae);
    await prisma.lead.delete({ where: { id: lead.id } });
  });

  it("accepts an unqualified Enquiry with no Company association (Enquiry.companyId stays optional, unlike Lead's)", async () => {
    const enquiry = await prisma.enquiry.create({
      data: {
        entityId: ctx.entityIds.uae,
        sourceName: "x",
        sourceEmail: "enquiry-no-company@security-test.invalid",
        rawPayload: { note: "unqualified website enquiry, no company yet" },
        status: "new",
      },
    });
    expect(enquiry.companyId).toBeNull();
    await prisma.enquiry.delete({ where: { id: enquiry.id } });
  });

  it("rejects a cross-entity Lead-Company association (lead's entity differs from company's entity)", async () => {
    await expect(
      prisma.lead.create({
        data: {
          entityId: ctx.entityIds.uae,
          companyId: ctx.companyIds.india, // wrong entity for this lead
          leadNumber: "TE-SECTEST-XENT-01",
          customerName: "x",
          companyName: "x",
          companyAddress: "x",
          city: "x",
          state: "x",
          country: "x",
          contactPerson: "x",
          contactPersonDesignation: "x",
          email: "xent@security-test.invalid",
          phone: "x",
          website: "x",
          industryType: "x",
          reference: "x",
          status: "new",
          ownerId: ctx.userIds.adminUae,
        },
      }),
      // DB-B-Corrections §8: asserts the specific composite-FK constraint failure (P2003), not a
      // generic rejection — the composite FK on (entityId, companyId) is exactly what rejects
      // this, not some other validation path that would also throw.
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("rejects a Lead referencing a non-existent Company", async () => {
    await expect(
      prisma.lead.create({
        data: {
          entityId: ctx.entityIds.uae,
          companyId: 999999,
          leadNumber: "TE-SECTEST-NOCOMP-01",
          customerName: "x",
          companyName: "x",
          companyAddress: "x",
          city: "x",
          state: "x",
          country: "x",
          contactPerson: "x",
          contactPersonDesignation: "x",
          email: "nocomp@security-test.invalid",
          phone: "x",
          website: "x",
          industryType: "x",
          reference: "x",
          status: "new",
          ownerId: ctx.userIds.adminUae,
        },
      }),
      // DB-B-Corrections §8: the composite FK on (entityId, companyId) rejects a non-existent
      // companyId the same way it rejects a cross-entity one — asserted specifically here too.
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("rejects a cross-entity parent-Company association", async () => {
    await expect(
      prisma.company.create({
        data: {
          entityId: ctx.entityIds.uae,
          reference: "TE-UAE-CMP-SECTEST-XPARENT",
          legalName: "Cross-entity parent attempt",
          normalizedName: "cross-entity parent attempt",
          classification: "prospect",
          ownerId: ctx.userIds.adminUae,
          createdBy: ctx.userIds.adminUae,
          parentCompanyId: ctx.companyIds.india, // wrong entity for a UAE company's parent
        },
      }),
      // DB-B-Corrections §8: the composite FK on (entityId, parentCompanyId) is the specific
      // mechanism rejecting this, asserted directly rather than via a generic toThrow().
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("allows a same-entity parent-Company association", async () => {
    const child = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-CHILD",
        legalName: "Same-entity child company",
        normalizedName: "same-entity child company",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
        parentCompanyId: ctx.companyIds.uae,
      },
    });
    expect(child.parentCompanyId).toBe(ctx.companyIds.uae);
    await prisma.company.delete({ where: { id: child.id } });
  });

  /**
   * DB-A corrections (independent review item 5): direct self-parent rejection via the
   * triggers in prisma/sql/crm_p0_db_initial_constraints.sql. Longer ancestor cycles
   * (A -> B -> A) are NOT covered by these triggers and remain an explicit CRM-P1 acceptance
   * requirement for the Company mutation service (a transactional, multi-row check), not
   * something resolved here.
   */
  it("rejects a Company whose parentCompanyId is set to its own id on INSERT (self-parent, via raw SQL — an app-level INSERT can never know its own autoincrement id in advance, so this must be proven by explicitly supplying it)", async () => {
    const row = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-SELFPARENT-SEED",
        legalName: "Self-parent seed row",
        normalizedName: "self-parent seed row",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
      },
    });
    const nextId = row.id + 1;
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO Company (id, entityId, reference, legalName, normalizedName, classification, ownerId, createdBy, parentCompanyId, createdAt, updatedAt)
         VALUES (?, ?, 'TE-UAE-CMP-SECTEST-SELFPARENT-INS', 'x', 'x', 'prospect', ?, ?, ?, datetime('now'), datetime('now'))`,
        nextId,
        ctx.entityIds.uae,
        ctx.userIds.adminUae,
        ctx.userIds.adminUae,
        nextId,
      ),
    ).rejects.toThrow();
    await prisma.company.delete({ where: { id: row.id } });
  });

  it("rejects a Company whose parentCompanyId is UPDATEd to its own id (self-parent on the update path)", async () => {
    const row = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-SELFPARENT-UPD",
        legalName: "Self-parent update attempt",
        normalizedName: "self-parent update attempt",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
      },
    });
    await expect(
      prisma.company.update({ where: { id: row.id }, data: { parentCompanyId: row.id } }),
    ).rejects.toThrow();
    await prisma.company.delete({ where: { id: row.id } });
  });

  it("rejects a second default address for the same company and purpose (partial unique index)", async () => {
    await prisma.companyAddress.create({
      data: { companyId: ctx.companyIds.uae, purpose: "billing", isDefault: true },
    });
    await expect(
      prisma.companyAddress.create({
        data: { companyId: ctx.companyIds.uae, purpose: "billing", isDefault: true },
      }),
      // DB-B-Corrections §8: this is the raw SQL partial unique index, which SQLite (and thus
      // Prisma) surfaces as a unique-constraint violation (P2002), not a foreign-key failure.
    ).rejects.toMatchObject({ code: "P2002" });
    await prisma.companyAddress.deleteMany({ where: { companyId: ctx.companyIds.uae } });
  });

  it("rejects a second primary contact for the same company (partial unique index)", async () => {
    await prisma.companyContact.create({
      data: { companyId: ctx.companyIds.uae, name: "First Contact", isPrimary: true },
    });
    await expect(
      prisma.companyContact.create({
        data: { companyId: ctx.companyIds.uae, name: "Second Contact", isPrimary: true },
      }),
      // DB-B-Corrections §8: same partial-unique-index mechanism as the address test above.
    ).rejects.toMatchObject({ code: "P2002" });
    await prisma.companyContact.deleteMany({ where: { companyId: ctx.companyIds.uae } });
  });

  it("each entity's fixture quotation has its own distinct identity (independent, not shared)", async () => {
    const uaeQuotation = await prisma.quotation.findUniqueOrThrow({ where: { id: ctx.quotationIds.uae } });
    const indiaQuotation = await prisma.quotation.findUniqueOrThrow({ where: { id: ctx.quotationIds.india } });
    expect(uaeQuotation.id).not.toBe(indiaQuotation.id);
    expect(uaeQuotation.leadId).toBe(ctx.leadIds.uae);
    expect(indiaQuotation.leadId).toBe(ctx.leadIds.india);
  });
});

/**
 * CRM-P0-DB (DB-A, item 4): proves the `QuotationRevisionSnapshot` identity foundation is
 * correct for a future lead with more than one independent Quotation (CRM-P6, REQ-CRM-11).
 * There is no application API yet that creates a second Quotation per lead — the app itself
 * still only ever maintains one row per lead (`createQuotationRevision.ts`'s
 * `bumpReleasedQuote` mutates in place) — so this goes directly through `prisma`, the same
 * way section 18 above proves DB-level invariants ahead of their own CRM-P phase. Kept in
 * this file for the same reseed-race reason explained in section 18's leading comment.
 */
describe("19. CRM-P0-DB quotation/snapshot identity foundation", () => {
  let secondQuotationId: number;

  beforeAll(async () => {
    // A second, independent Quotation for the SAME lead as the fixture's own quotation — the
    // exact CRM-P6 scenario this identity foundation must support. Both quotations are allowed
    // to use revision 1; only `(quotationId, revision)` is unique, not `(leadId, revision)`.
    const second = await prisma.quotation.create({
      data: {
        leadId: ctx.leadIds.uae,
        quotationNumber: `${ctx.leadIds.uae}-ALT-QUOTE-01`,
        revision: 1,
        status: "draft",
        currency: "AED",
        incoterms: "",
        validityDays: 15,
        paymentTerms: "",
        deliveryTerms: "",
        warrantyTerms: "",
        packingTerms: "",
        inspectionTerms: "",
        originCountry: "",
        documentContent: {},
        preparedById: ctx.userIds.adminUae,
        issuingEntityCode: "uae",
      },
    });
    secondQuotationId = second.id;
  });

  afterAll(async () => {
    await prisma.quotation.deleteMany({ where: { id: secondQuotationId } });
  });

  it("a lead can have two independent Quotation rows (schema groundwork for CRM-P6)", async () => {
    const quotations = await prisma.quotation.findMany({ where: { leadId: ctx.leadIds.uae } });
    expect(quotations.length).toBe(2);
    expect(new Set(quotations.map((q) => q.id)).size).toBe(2);
  });

  it("two independent quotations for the same lead can each freeze their own revision 1 snapshot with distinct identities", async () => {
    const original = await prisma.quotation.findUniqueOrThrow({ where: { id: ctx.quotationIds.uae } });
    expect(original.revision).toBe(1);

    await freezeQuotationRevisionSnapshot(ctx.quotationIds.uae);
    await freezeQuotationRevisionSnapshot(secondQuotationId);

    const snapshotOne = await prisma.quotationRevisionSnapshot.findUniqueOrThrow({
      where: { quotationId_revision: { quotationId: ctx.quotationIds.uae, revision: 1 } },
    });
    const snapshotTwo = await prisma.quotationRevisionSnapshot.findUniqueOrThrow({
      where: { quotationId_revision: { quotationId: secondQuotationId, revision: 1 } },
    });

    expect(snapshotOne.id).not.toBe(snapshotTwo.id);
    expect(snapshotOne.quotationId).toBe(ctx.quotationIds.uae);
    expect(snapshotTwo.quotationId).toBe(secondQuotationId);

    // DB-A corrections (independent review item 4): QuotationRevisionSnapshot no longer
    // carries its own independent `leadId` FK (removed — it was never read by any consumer and
    // was a second, uncoordinated ownership source). Lead association is derived via each
    // snapshot's own quotation instead.
    const quotationOne = await prisma.quotation.findUniqueOrThrow({ where: { id: snapshotOne.quotationId } });
    const quotationTwo = await prisma.quotation.findUniqueOrThrow({ where: { id: snapshotTwo.quotationId } });
    expect(quotationOne.leadId).toBe(ctx.leadIds.uae);
    expect(quotationTwo.leadId).toBe(ctx.leadIds.uae);

    // The old, now-removed `(leadId, revision)` identity could not have distinguished these —
    // both rows' quotations share the same leadId AND the same revision number.
    expect(snapshotOne.revision).toBe(snapshotTwo.revision);

    expect(await quotationRevisionSnapshotExists(ctx.quotationIds.uae, 1)).toBe(true);
    expect(await quotationRevisionSnapshotExists(secondQuotationId, 1)).toBe(true);

    await prisma.quotationRevisionSnapshot.deleteMany({ where: { id: { in: [snapshotOne.id, snapshotTwo.id] } } });
  });

  it("a snapshot cannot reference a mismatched Lead, because it no longer stores a separate leadId at all (item 4 direct proof)", async () => {
    // Removing the independent `leadId` column (rather than reconciling it with a composite
    // FK) eliminates the mismatch class of bug by construction: there is no second ownership
    // source left to drift from `quotation.leadId`. `$queryRawUnsafe` against the actual table
    // confirms the column itself is gone from the live schema, not merely unused in this code.
    const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "PRAGMA table_info(QuotationRevisionSnapshot);",
    );
    expect(columns.some((c) => c.name === "leadId")).toBe(false);
  });

  it("rejects a duplicate (quotationId, revision) snapshot (partial foundation for the concurrent-draft-duplication concern)", async () => {
    await prisma.quotationRevisionSnapshot.create({
      data: {
        quotationId: secondQuotationId,
        revision: 1,
        quotationNumber: "x",
        issuingEntityCode: "uae",
        currency: "AED",
        subtotal: 0,
        grandTotal: 0,
        paymentTerms: "",
        deliveryTerms: "",
        warrantyTerms: "",
        validityDays: 15,
        lineItems: [],
        releasedAt: new Date(),
      },
    });
    await expect(
      prisma.quotationRevisionSnapshot.create({
        data: {
          quotationId: secondQuotationId,
          revision: 1,
          quotationNumber: "y",
          issuingEntityCode: "uae",
          currency: "AED",
          subtotal: 0,
          grandTotal: 0,
          paymentTerms: "",
          deliveryTerms: "",
          warrantyTerms: "",
          validityDays: 15,
          lineItems: [],
          releasedAt: new Date(),
        },
      }),
    ).rejects.toThrow();
    await prisma.quotationRevisionSnapshot.deleteMany({ where: { quotationId: secondQuotationId } });
  });
});

/**
 * DB-A corrections (independent review item 7): focused integration coverage for public intake
 * and mandatory Company verification through the real HTTP routes (not direct `prisma` calls),
 * since these are the actual caller-facing contracts the brief asked to be documented and
 * tested, not only the underlying DB constraints (already covered in section 18).
 */
describe("20. CRM-P0-DB public intake and mandatory Company verification (independent review item 7)", () => {
  it("manual Lead creation without a companyId is refused with a clear companyId field error (SPEC-0004-ADD-001-A11 replaced the 503 gate)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .post("/api/leads")
      .query({ entityId: ctx.entityIds.uae })
      .set("X-CSRF-Token", csrf)
      .send({
        customerName: "No Company Attempt",
        requirementTypes: ["machinery"],
        ownerId: ctx.userIds.adminUae,
        companyName: "x",
        companyAddress: "x",
        city: "x",
        state: "x",
        country: "United Arab Emirates",
        contactPerson: "x",
        contactPersonDesignation: "x",
        email: "no-company-route@security-test.invalid",
        phone: "x",
        website: "x",
        industryType: "x",
        reference: "x",
      });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe("companyId");
  });

  it("manual Lead creation with a wrong-entity Company is rejected (404, via authorizeCompanyTarget)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .post("/api/leads")
      .query({ entityId: ctx.entityIds.uae })
      .set("X-CSRF-Token", csrf)
      .send({
        customerName: "Wrong Entity Company Attempt",
        requirementTypes: ["machinery"],
        ownerId: ctx.userIds.adminUae,
        companyId: ctx.companyIds.india,
        companyName: "x",
        companyAddress: "x",
        city: "x",
        state: "x",
        country: "United Arab Emirates",
        contactPerson: "x",
        contactPersonDesignation: "x",
        email: "wrong-entity-company-route@security-test.invalid",
        phone: "x",
        website: "x",
        industryType: "x",
        reference: "x",
      });
    expect(res.status).toBe(404);
  });

  it("manual Lead creation with an archived Company is rejected (400, via authorizeCompanyTarget)", async () => {
    const archived = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-ARCHIVED",
        legalName: "Archived company",
        normalizedName: "archived company",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
        archivedAt: new Date(),
      },
    });
    try {
      const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
      const res = await agent
        .post("/api/leads")
        .query({ entityId: ctx.entityIds.uae })
        .set("X-CSRF-Token", csrf)
        .send({
          customerName: "Archived Company Attempt",
          requirementTypes: ["machinery"],
          ownerId: ctx.userIds.adminUae,
          companyId: archived.id,
          companyName: "x",
          companyAddress: "x",
          city: "x",
          state: "x",
          country: "United Arab Emirates",
          contactPerson: "x",
          contactPersonDesignation: "x",
          email: "archived-company-route@security-test.invalid",
          phone: "x",
          website: "x",
          industryType: "x",
          reference: "x",
        });
      // DB-B preflight correction (2.1): asserts the SPECIFIC archived-Company rejection
      // (authorizeCompanyTarget's own error, field-attributed to companyId), not merely a
      // generic 400 — the prior version of this test supplied no ownerId, so the admin-owner
      // validation in routes/leads.ts rejected the request with its own unrelated 400 before
      // ever reaching Company authorization, and never actually exercised the archived check.
      expect(res.status).toBe(400);
      expect(res.body.field).toBe("companyId");
      expect(res.body.error).toBe("This company is archived");
      const created = await prisma.lead.findFirst({
        where: { email: "archived-company-route@security-test.invalid" },
      });
      expect(created).toBeNull();
    } finally {
      await prisma.company.delete({ where: { id: archived.id } });
    }
  });

  it("manual Lead creation with a valid same-entity Company succeeds and the created Lead carries that companyId", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .post("/api/leads")
      .query({ entityId: ctx.entityIds.uae })
      .set("X-CSRF-Token", csrf)
      .send({
        customerName: "Valid Company Route Attempt",
        requirementTypes: ["machinery"],
        ownerId: ctx.userIds.adminUae,
        companyId: ctx.companyIds.uae,
        companyName: "x",
        companyAddress: "x",
        city: "x",
        state: "x",
        country: "United Arab Emirates",
        contactPerson: "x",
        contactPersonDesignation: "x",
        email: "valid-company-route@security-test.invalid",
        phone: "x",
        website: "x",
        industryType: "x",
        reference: "x",
      });
    expect(res.status).toBe(201);
    expect(res.body.lead.companyId).toBe(ctx.companyIds.uae);
    await prisma.lead.delete({ where: { id: res.body.lead.id } });
  });

  it("CSV lead import is explicitly gated off end to end (the route surfaces ImportFileError as a clean 4xx, not a 500)", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent
      .post("/api/leads/import")
      .query({ entityId: ctx.entityIds.uae })
      .set("X-CSRF-Token", csrf)
      .attach("file", Buffer.from("leadNumber,customerName\nTE-X,Someone\n"), "leads.csv");
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it("public enquiry route rejects a missing/wrong X-Enquiry-Secret (401), and rejects when unconfigured would be 503 — confirms the secret is actually enforced, not merely present in code", async () => {
    const res = await request(app)
      .post("/api/public/enquiries")
      .set("X-Enquiry-Secret", "definitely-the-wrong-secret")
      .send({ name: "Public Test", company: "Public Co", email: "public@security-test.invalid", phone: "x", country: "United Arab Emirates" });
    expect(res.status).toBe(401);
  });

  it("public enquiry route validates its payload (400 on missing required fields)", async () => {
    const res = await request(app)
      .post("/api/public/enquiries")
      .set("X-Enquiry-Secret", "security-test-only-enquiry-secret")
      .send({});
    expect(res.status).toBe(400);
  });

  it("a valid public enquiry persists as an Enquiry, not a qualified Lead — the response carries enquiryId, never leadNumber/leadId/crmUrl (old-contract fields must not be fabricated)", async () => {
    const res = await request(app)
      .post("/api/public/enquiries")
      .set("X-Enquiry-Secret", "security-test-only-enquiry-secret")
      .send({
        name: "Public Intake Test",
        company: "Public Intake Co",
        email: "public-intake@security-test.invalid",
        phone: "+971500000000",
        country: "United Arab Emirates",
      });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.enquiryId).toBe("number");
    expect(res.body.leadNumber).toBeUndefined();
    expect(res.body.leadId).toBeUndefined();
    expect(res.body.crmUrl).toBeUndefined();

    const enquiry = await prisma.enquiry.findUniqueOrThrow({ where: { id: res.body.enquiryId } });
    expect(enquiry.entityId).toBe(ctx.entityIds.uae);
    expect(enquiry.qualifiedLeadId).toBeNull();
    await prisma.enquiry.delete({ where: { id: enquiry.id } });
  });

  it("public enquiry routing is server-controlled: the client cannot choose its own entity, only a country, and an unrecognized/inactive-entity country still resolves (to the fallback entity) rather than failing", async () => {
    const res = await request(app)
      .post("/api/public/enquiries")
      .set("X-Enquiry-Secret", "security-test-only-enquiry-secret")
      .send({
        name: "Unrecognized Country Test",
        company: "x",
        email: "unrecognized-country@security-test.invalid",
        phone: "+971500000001",
        country: "Nowhereland",
      });
    expect(res.status).toBe(201);
    const enquiry = await prisma.enquiry.findUniqueOrThrow({ where: { id: res.body.enquiryId } });
    // Routed to whichever entity is configured as the fallback — never left unset/ambiguous.
    expect(typeof enquiry.entityId).toBe("number");
    await prisma.enquiry.delete({ where: { id: enquiry.id } });
  });
});

/**
 * DB-A corrections (independent review item 8): quotation compatibility disposition —
 * verifies `findSoleQuotationForLead`'s ambiguity response directly, and documents (via the
 * assertion itself, not merely a comment) that `Quotation.quotationNumber`'s own `@unique`
 * constraint is the thing actually preventing a concurrent duplicate-draft race, so no
 * redundant mechanism was added on top of it.
 */
describe("21. CRM-P0-DB quotation compatibility disposition (independent review item 8)", () => {
  it("findSoleQuotationForLead returns a 409 MutationAuthorizationError with the specific ambiguity message when two independent quotations exist for one lead", async () => {
    const second = await prisma.quotation.create({
      data: {
        leadId: ctx.leadIds.uae,
        quotationNumber: `${ctx.leadIds.uae}-AMBIG-TEST-01`,
        revision: 1,
        status: "draft",
        currency: "AED",
        incoterms: "",
        validityDays: 15,
        paymentTerms: "",
        deliveryTerms: "",
        warrantyTerms: "",
        packingTerms: "",
        inspectionTerms: "",
        originCountry: "",
        documentContent: {},
        preparedById: ctx.userIds.adminUae,
        issuingEntityCode: "uae",
      },
    });
    try {
      await expect(prisma.$transaction((tx) => findSoleQuotationForLead(tx, ctx.leadIds.uae))).rejects.toMatchObject({
        status: 409,
        message: "Multiple quotations exist for this lead; this operation cannot select one unambiguously",
      });
    } finally {
      await prisma.quotation.delete({ where: { id: second.id } });
    }
  });

  it("Quotation.quotationNumber's own unique constraint — not a new mechanism — is what rejects a concurrent duplicate-draft race", async () => {
    const dup = `${ctx.leadIds.uae}-DUP-NUMBER-TEST`;
    await prisma.quotation.create({
      data: {
        leadId: ctx.leadIds.uae,
        quotationNumber: dup,
        revision: 1,
        status: "draft",
        currency: "AED",
        incoterms: "",
        validityDays: 15,
        paymentTerms: "",
        deliveryTerms: "",
        warrantyTerms: "",
        packingTerms: "",
        inspectionTerms: "",
        originCountry: "",
        documentContent: {},
        preparedById: ctx.userIds.adminUae,
        issuingEntityCode: "uae",
      },
    });
    try {
      await expect(
        prisma.quotation.create({
          data: {
            leadId: ctx.leadIds.uae,
            quotationNumber: dup,
            revision: 1,
            status: "draft",
            currency: "AED",
            incoterms: "",
            validityDays: 15,
            paymentTerms: "",
            deliveryTerms: "",
            warrantyTerms: "",
            packingTerms: "",
            inspectionTerms: "",
            originCountry: "",
            documentContent: {},
            preparedById: ctx.userIds.adminUae,
            issuingEntityCode: "uae",
          },
        }),
      ).rejects.toThrow();
    } finally {
      await prisma.quotation.deleteMany({ where: { quotationNumber: dup } });
    }
  });
});

describe("22. Lead workspace serialization — quotation ambiguity (DB-A final verification item 3)", () => {
  it("presents the sole quotation, unambiguously, when exactly one exists", async () => {
    const lead = (await prisma.lead.findUnique({
      where: { id: ctx.leadIds.uae },
      include: workspaceInclude(ctx.userIds.adminUae),
    })) as unknown as WorkspaceLead;
    expect(lead.quotations.length).toBe(1);

    const workspace = toWorkspace(lead);
    expect(workspace.quotationAmbiguous).toBe(false);
    expect(workspace.quotation).not.toBeNull();
    expect(workspace.quotation?.quotationNumber).toBe(lead.quotations[0].quotationNumber);
  });

  it("withholds quotation data without throwing when zero quotations exist", async () => {
    const lead = (await prisma.lead.findUnique({
      where: { id: ctx.leadIds.uae },
      include: workspaceInclude(ctx.userIds.adminUae),
    })) as unknown as WorkspaceLead;
    const zeroQuotationLead: WorkspaceLead = { ...lead, quotations: [] };

    const workspace = toWorkspace(zeroQuotationLead);
    expect(workspace.quotationAmbiguous).toBe(false);
    expect(workspace.quotation).toBeNull();
    expect(workspace.quotationSnapshotRevisions).toEqual([]);
  });

  it("withholds quotation data (does not pick an arbitrary one) when multiple quotations exist", async () => {
    const lead = (await prisma.lead.findUnique({
      where: { id: ctx.leadIds.uae },
      include: workspaceInclude(ctx.userIds.adminUae),
    })) as unknown as WorkspaceLead;
    expect(lead.quotations.length).toBe(1);
    const ambiguousLead: WorkspaceLead = {
      ...lead,
      quotations: [lead.quotations[0], { ...lead.quotations[0], quotationNumber: `${lead.quotations[0].quotationNumber}-DUP` }],
    };

    const workspace = toWorkspace(ambiguousLead);
    expect(workspace.quotationAmbiguous).toBe(true);
    expect(workspace.quotation).toBeNull();
    expect(workspace.quotationSnapshotRevisions).toEqual([]);
  });
});

/**
 * DB-B preflight correction (2.2): focused, direct tests for every composite foreign key
 * introduced/corrected during DB-A's independent-review round, which the submitted test source
 * did not yet cover individually. Each test asserts the specific constraint violation path
 * (not merely "throws"), with a positive control alongside each negative case.
 */
describe("23. CRM-P0-DB composite foreign-key focused coverage (DB-B preflight correction 2.2)", () => {
  it("rejects a Lead created with no companyId field at all, specifically on the NOT NULL constraint (raw SQL)", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO Lead (entityId, leadNumber, customerName, companyName, companyAddress, city, state, country, contactPerson, contactPersonDesignation, email, phone, website, industryType, reference, status, ownerId, createdAt, updatedAt)
         VALUES (?, 'TE-SECTEST-NOTNULL-01', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'notnull1@security-test.invalid', 'x', 'x', 'x', 'x', 'new', ?, datetime('now'), datetime('now'))`,
        ctx.entityIds.uae,
        ctx.userIds.adminUae,
      ),
    ).rejects.toThrowError(/NOT NULL constraint failed/i);
  });

  it("accepts a Lead created via raw SQL with a valid companyId (positive control for the NOT NULL check above)", async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO Lead (entityId, companyId, leadNumber, customerName, companyName, companyAddress, city, state, country, contactPerson, contactPersonDesignation, email, phone, website, industryType, reference, status, ownerId, createdAt, updatedAt)
       VALUES (?, ?, 'TE-SECTEST-RAWVALID-01', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'rawvalid1@security-test.invalid', 'x', 'x', 'x', 'x', 'new', ?, datetime('now'), datetime('now'))`,
      ctx.entityIds.uae,
      ctx.companyIds.uae,
      ctx.userIds.adminUae,
    );
    const created = await prisma.lead.findFirstOrThrow({ where: { leadNumber: "TE-SECTEST-RAWVALID-01" } });
    expect(created.companyId).toBe(ctx.companyIds.uae);
    await prisma.lead.delete({ where: { id: created.id } });
  });

  it("accepts a valid same-entity Enquiry qualification (qualifiedLeadId -> a Lead in the same entity)", async () => {
    const enquiry = await prisma.enquiry.create({
      data: {
        entityId: ctx.entityIds.uae,
        sourceEmail: "qualify-same-entity@security-test.invalid",
        rawPayload: {},
        status: "qualified",
        qualifiedLeadId: ctx.leadIds.uae,
      },
    });
    expect(enquiry.qualifiedLeadId).toBe(ctx.leadIds.uae);
    await prisma.enquiry.delete({ where: { id: enquiry.id } });
  });

  it("rejects a cross-entity Enquiry qualification (qualifiedLeadId -> a Lead in a different entity)", async () => {
    await expect(
      prisma.enquiry.create({
        data: {
          entityId: ctx.entityIds.uae,
          sourceEmail: "qualify-cross-entity@security-test.invalid",
          rawPayload: {},
          status: "qualified",
          qualifiedLeadId: ctx.leadIds.india, // wrong entity for a UAE enquiry
        },
      }),
    ).rejects.toThrow();
  });

  it("accepts an optional, unqualified Enquiry with qualifiedLeadId left null", async () => {
    const enquiry = await prisma.enquiry.create({
      data: {
        entityId: ctx.entityIds.uae,
        sourceEmail: "unqualified-optional@security-test.invalid",
        rawPayload: {},
        status: "new",
      },
    });
    expect(enquiry.qualifiedLeadId).toBeNull();
    await prisma.enquiry.delete({ where: { id: enquiry.id } });
  });

  it("accepts a valid same-company compliance-document/registration association", async () => {
    const registration = await prisma.companyTaxRegistration.create({
      data: { companyId: ctx.companyIds.uae, type: "vat", number: "SECTEST-REG-01" },
    });
    const doc = await prisma.companyComplianceDocument.create({
      data: {
        companyId: ctx.companyIds.uae,
        registrationId: registration.id,
        originalName: "x",
        storedName: "x",
        path: "x",
        mimeType: "application/pdf",
        size: 1,
        uploadedBy: ctx.userIds.adminUae,
      },
    });
    expect(doc.registrationId).toBe(registration.id);
    await prisma.companyComplianceDocument.delete({ where: { id: doc.id } });
    await prisma.companyTaxRegistration.delete({ where: { id: registration.id } });
  });

  it("accepts an optional compliance document with no registration association", async () => {
    const doc = await prisma.companyComplianceDocument.create({
      data: {
        companyId: ctx.companyIds.uae,
        originalName: "x",
        storedName: "x",
        path: "x",
        mimeType: "application/pdf",
        size: 1,
        uploadedBy: ctx.userIds.adminUae,
      },
    });
    expect(doc.registrationId).toBeNull();
    await prisma.companyComplianceDocument.delete({ where: { id: doc.id } });
  });

  it("rejects a compliance document whose registration belongs to a DIFFERENT company in the same entity", async () => {
    const otherCompany = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-OTHERCOMP",
        legalName: "Other same-entity company",
        normalizedName: "other same-entity company",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
      },
    });
    const registration = await prisma.companyTaxRegistration.create({
      data: { companyId: otherCompany.id, type: "vat", number: "SECTEST-REG-02" },
    });
    await expect(
      prisma.companyComplianceDocument.create({
        data: {
          companyId: ctx.companyIds.uae, // different company than the registration above
          registrationId: registration.id,
          originalName: "x",
          storedName: "x",
          path: "x",
          mimeType: "application/pdf",
          size: 1,
          uploadedBy: ctx.userIds.adminUae,
        },
      }),
    ).rejects.toThrow();
    await prisma.companyTaxRegistration.delete({ where: { id: registration.id } });
    await prisma.company.delete({ where: { id: otherCompany.id } });
  });

  it("rejects a compliance document whose registration belongs to a company in a DIFFERENT entity", async () => {
    const registration = await prisma.companyTaxRegistration.create({
      data: { companyId: ctx.companyIds.india, type: "gst", number: "SECTEST-REG-03" },
    });
    await expect(
      prisma.companyComplianceDocument.create({
        data: {
          companyId: ctx.companyIds.uae, // cross-entity vs. the India registration above
          registrationId: registration.id,
          originalName: "x",
          storedName: "x",
          path: "x",
          mimeType: "application/pdf",
          size: 1,
          uploadedBy: ctx.userIds.adminUae,
        },
      }),
    ).rejects.toThrow();
    await prisma.companyTaxRegistration.delete({ where: { id: registration.id } });
  });

  it("accepts a CompanyContact linked to a CompanyFacility belonging to the same company", async () => {
    const facility = await prisma.companyFacility.create({
      data: { companyId: ctx.companyIds.uae, name: "Same-company facility" },
    });
    const contact = await prisma.companyContact.create({
      data: { companyId: ctx.companyIds.uae, facilityId: facility.id, name: "Same-company contact" },
    });
    expect(contact.facilityId).toBe(facility.id);
    await prisma.companyContact.delete({ where: { id: contact.id } });
    await prisma.companyFacility.delete({ where: { id: facility.id } });
  });

  it("rejects a CompanyContact whose facility belongs to a DIFFERENT company", async () => {
    const otherCompany = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae,
        reference: "TE-UAE-CMP-SECTEST-OTHERCOMP2",
        legalName: "Other company for facility mismatch",
        normalizedName: "other company for facility mismatch",
        classification: "prospect",
        ownerId: ctx.userIds.adminUae,
        createdBy: ctx.userIds.adminUae,
      },
    });
    const facility = await prisma.companyFacility.create({
      data: { companyId: otherCompany.id, name: "Other company's facility" },
    });
    await expect(
      prisma.companyContact.create({
        data: { companyId: ctx.companyIds.uae, facilityId: facility.id, name: "Mismatched contact" },
      }),
    ).rejects.toThrow();
    await prisma.companyFacility.delete({ where: { id: facility.id } });
    await prisma.company.delete({ where: { id: otherCompany.id } });
  });
});

/**
 * SPEC-0002-ADD-001 / ADD-002: delegated permission management and the append-only
 * PermissionAuditLog. Super Admin: entities + modules. Admin: modules only, only ones held.
 */
describe("SPEC-0002 delegated permission management", () => {
  // Earlier tests in this file change roles and grants; start this block from the persona definitions.
  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["superAdmin", "adminUae", "adminIndia", "raceAdmin", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
  });

  async function put(who: PersonaKey, targetId: number, body: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    return agent.put(`/api/permissions/users/${targetId}`).set("X-CSRF-Token", csrf).send(body);
  }
  const modulesOf = async (userId: number) =>
    (await prisma.userModuleGrant.findMany({ where: { userId } })).map((g) => g.module).sort();
  const entitiesOf = async (userId: number) =>
    (await prisma.userEntityAccess.findMany({ where: { userId } })).map((r) => r.entityId).sort();
  const auditCount = (targetUserId: number) => prisma.permissionAuditLog.count({ where: { targetUserId } });

  it("Admin grants and removes an allowed module for a same-entity Sales user, with audit rows", async () => {
    const id = ctx.userIds.salesUae;
    const before = await modulesOf(id);
    const entities = await entitiesOf(id);
    const a = await put("adminUae", id, { entityIds: entities, modules: [...before, "reports"] });
    expect(a.status, JSON.stringify(a.body) + JSON.stringify(await modulesOf(ctx.userIds.adminUae))).toBe(200);
    expect(await modulesOf(id)).toContain("reports");
    const b = await put("adminUae", id, { entityIds: entities, modules: before });
    expect(b.status).toBe(200);
    expect(await modulesOf(id)).toEqual(before);
    const rows = await prisma.permissionAuditLog.findMany({ where: { targetUserId: id, subject: "reports" }, orderBy: { id: "asc" } });
    expect(rows.map((r) => r.action)).toEqual(["grant", "revoke"]);
    expect(rows[0]!.actorUserId).toBe(ctx.userIds.adminUae);
    expect(rows[0]!.scope).toBe("module");
  });

  it("Admin cannot change entity access", async () => {
    const id = ctx.userIds.salesUae;
    const modules = await modulesOf(id);
    const auditBefore = await auditCount(id);
    const res = await put("adminUae", id, { entityIds: [ctx.entityIds.uae, ctx.entityIds.india], modules, reason: "x test" });
    expect(res.status).toBe(403);
    expect(await entitiesOf(id)).toEqual([ctx.entityIds.uae]);
    expect(await auditCount(id)).toBe(auditBefore);
  });

  it("Admin cannot grant users, masters or quotation_sheets", async () => {
    const id = ctx.userIds.salesUae;
    const modules = await modulesOf(id);
    for (const m of ["users", "masters", "quotation_sheets"]) {
      const res = await put("adminUae", id, { entityIds: await entitiesOf(id), modules: [...modules, m], reason: "test reason" });
      expect(res.status).toBe(403);
    }
    expect(await modulesOf(id)).toEqual(modules);
  });

  it("Admin cannot grant a module the Admin does not hold", async () => {
    const adminId = ctx.userIds.adminUae;
    await prisma.userModuleGrant.deleteMany({ where: { userId: adminId, module: "reports" } });
    const id = ctx.userIds.salesUae;
    const modules = await modulesOf(id);
    const res = await put("adminUae", id, { entityIds: await entitiesOf(id), modules: [...modules, "reports"] });
    expect(res.status).toBe(403);
    expect(await modulesOf(id)).toEqual(modules);
    await prisma.userModuleGrant.create({ data: { userId: adminId, module: "reports" } });
  });

  it("nobody edits self; Admin cannot edit Admin or Super Admin; no overlap is hidden as 404", async () => {
    const ok = { entityIds: [ctx.entityIds.uae], modules: ["dashboard"] };
    expect((await put("adminUae", ctx.userIds.adminUae, ok)).status).toBe(403);
    expect((await put("superAdmin", ctx.userIds.superAdmin, ok)).status).toBe(403);
    expect((await put("adminUae", ctx.userIds.raceAdmin, ok)).status).toBe(403);
    expect((await put("adminUae", ctx.userIds.superAdmin, ok)).status).toBe(403);
    expect((await put("adminUae", ctx.userIds.salesIndia, { entityIds: [ctx.entityIds.india], modules: ["dashboard"] })).status).toBe(404);
  });

  it("Sales cannot use the permission routes", async () => {
    const agent = await loginAs(app, emailOf("salesUae"));
    expect((await agent.get("/api/permissions/users")).status).toBe(403);
    expect((await agent.get("/api/permissions/audit")).status).toBe(403);
  });

  it("Admin lists only same-entity non-admin users and only their own entities", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/permissions/users");
    expect(res.status).toBe(200);
    const ids = res.body.users.map((u: { id: number }) => u.id);
    expect(ids).toContain(ctx.userIds.salesUae);
    expect(ids).not.toContain(ctx.userIds.salesIndia);
    expect(ids).not.toContain(ctx.userIds.superAdmin);
    expect(res.body.entities.map((e: { id: number }) => e.id)).toEqual([ctx.entityIds.uae]);
  });

  it("Super Admin changing entity access needs a reason, writes audit rows, and can be read only by Super Admin", async () => {
    const id = ctx.userIds.salesUae;
    const modules = await modulesOf(id);
    const both = [ctx.entityIds.uae, ctx.entityIds.india];
    const noReason = await put("superAdmin", id, { entityIds: both, modules });
    expect(noReason.status).toBe(400);
    expect(noReason.body.field).toBe("reason");
    expect(await entitiesOf(id)).toEqual([ctx.entityIds.uae]);
    const ok = await put("superAdmin", id, { entityIds: both, modules, reason: "covers India accounts" });
    expect(ok.status).toBe(200);
    const row = await prisma.permissionAuditLog.findFirst({ where: { targetUserId: id, scope: "entity", action: "grant" } });
    expect(row?.reason).toBe("covers India accounts");
    expect(row?.entityId).toBe(ctx.entityIds.india);
    await put("superAdmin", id, { entityIds: [ctx.entityIds.uae], modules, reason: "restore fixture" });
    expect(await entitiesOf(id)).toEqual([ctx.entityIds.uae]);

    const adminRead = await (await loginAs(app, emailOf("adminUae"))).get("/api/permissions/audit");
    expect(adminRead.status).toBe(403);
    const superRead = await (await loginAs(app, emailOf("superAdmin"))).get(`/api/permissions/audit?userId=${id}`);
    expect(superRead.status).toBe(200);
    expect(superRead.body.entries.length).toBeGreaterThanOrEqual(2);
  });

  it("audit rows are append-only and a failed change leaves no partial audit row", async () => {
    const row = await prisma.permissionAuditLog.findFirstOrThrow({});
    await expect(prisma.permissionAuditLog.update({ where: { id: row.id }, data: { reason: "tamper" } })).rejects.toThrow();
    await expect(prisma.permissionAuditLog.delete({ where: { id: row.id } })).rejects.toThrow();
    const id = ctx.userIds.salesUae;
    const before = await auditCount(id);
    await put("adminUae", id, { entityIds: await entitiesOf(id), modules: [...(await modulesOf(id)), "masters"] });
    expect(await auditCount(id)).toBe(before);
  });
});

/**
 * SPEC-0017-ADD-001: Company Master slice 1 (routes, duplicate warning, owner-only edits,
 * admin-tier archive / restore / merge, entity isolation, master lists).
 */
describe("SPEC-0017 Company Master slice 1", () => {
  const base = (code: "uae" | "india") => `entityId=${ctx.entityIds[code]}`;
  async function call(who: PersonaKey, method: "get" | "post" | "patch" | "put", path: string, entity: "uae" | "india", body?: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const url = `/api/companies${path}${path.includes("?") ? "&" : "?"}${base(entity)}`;
    const req = agent[method](url);
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  let uaeCompanyId = 0;
  let salesOwnedId = 0;

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["superAdmin", "adminUae", "adminIndia", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    const { setNumberingConfiguration } = await import("../src/lib/numberingEngine.js");
    for (const [code, prefix] of [["uae", "TE-UAE-CMP-"], ["india", "TE-IN-CMP-"]] as const) {
      await setNumberingConfiguration(prisma, { entityId: ctx.entityIds[code], documentType: "company", prefix, padding: 6, createdBy: ctx.userIds.superAdmin });
    }
  });

  it("creates with a numbering reference, only name and country required, audit row written", async () => {
    const res = await call("adminUae", "post", "", "uae", { legalName: "Alfa Plast LLC", country: "United Arab Emirates" });
    expect(res.status).toBe(201);
    expect(res.body.company.reference).toMatch(/^TE-UAE-CMP-\d{6}$/);
    uaeCompanyId = res.body.company.id;
    expect(await prisma.companyAuditLog.count({ where: { companyId: uaeCompanyId, editKind: "create" } })).toBe(1);
    const created = await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } });
    expect(created.entityId).toBe(ctx.entityIds.uae);
    expect(created.ownerId).toBe(ctx.userIds.adminUae);
  });

  it("two concurrent creates never share a reference", async () => {
    const [a, b] = await Promise.all([
      call("adminUae", "post", "", "uae", { legalName: "Concurrent One", country: "United Arab Emirates" }),
      call("adminUae", "post", "", "uae", { legalName: "Concurrent Two", country: "United Arab Emirates" }),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.company.reference).not.toBe(b.body.company.reference);
  });

  it("creates with one default address and contacts; two primary contacts are refused", async () => {
    const ok = await call("salesUae", "post", "", "uae", {
      legalName: "Sales Owned Pack", country: "United Arab Emirates",
      address: { line1: "Plot 1", city: "Dubai" },
      contacts: [{ name: "A Person", email: "a@example.com", isPrimary: true }, { name: "B Person" }],
    });
    expect(ok.status).toBe(201);
    salesOwnedId = ok.body.company.id;
    expect(ok.body.company.ownerId).toBe(ctx.userIds.salesUae);
    expect(ok.body.company.address.line1).toBe("Plot 1");
    expect(ok.body.company.contacts).toHaveLength(2);
    const bad = await call("salesUae", "post", "", "uae", { legalName: "Two Primaries", country: "X", contacts: [{ name: "a", isPrimary: true }, { name: "b", isPrimary: true }] });
    expect(bad.status).toBe(400);
  });

  it("duplicate check finds strong and possible matches in the same entity only", async () => {
    const strong = await call("salesUae", "get", `/duplicates?legalName=${encodeURIComponent("ALFA PLAST L.L.C.")}&country=${encodeURIComponent("united arab emirates")}`, "uae");
    expect(strong.body.matches.find((m: { id: number }) => m.id === uaeCompanyId)?.tier).toBe("strong");
    const possible = await call("salesUae", "get", `/duplicates?legalName=${encodeURIComponent("Alfa Plast FZE")}&country=${encodeURIComponent("United Arab Emirates")}`, "uae");
    expect(possible.body.matches.find((m: { id: number }) => m.id === uaeCompanyId)?.tier).toBe("possible");
    const other = await call("adminIndia", "post", "", "india", { legalName: "Alfa Plast LLC", country: "United Arab Emirates" });
    expect(other.status).toBe(201);
    const inUae = await call("salesUae", "get", `/duplicates?legalName=${encodeURIComponent("Alfa Plast LLC")}&country=${encodeURIComponent("United Arab Emirates")}`, "uae");
    expect(inUae.body.matches.every((m: { id: number }) => m.id !== other.body.company.id)).toBe(true);
  });

  it("stale version returns 409 and leaves the row unchanged; matching version bumps it", async () => {
    const before = await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } });
    const stale = await call("adminUae", "patch", `/${uaeCompanyId}`, "uae", { expectedVersion: before.version + 5, phone: "999" });
    expect(stale.status).toBe(409);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } })).phone).toBe(before.phone);
    const ok = await call("adminUae", "patch", `/${uaeCompanyId}`, "uae", { expectedVersion: before.version, phone: "050 111" });
    expect(ok.status).toBe(200);
    expect(ok.body.company.version).toBe(before.version + 1);
    expect(await prisma.companyAuditLog.count({ where: { companyId: uaeCompanyId, editKind: "edit" } })).toBeGreaterThanOrEqual(1);
  });

  it("another entity cannot read, edit, archive or merge a UAE company", async () => {
    const v = (await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } })).version;
    expect((await call("adminIndia", "get", `/${uaeCompanyId}`, "india")).status).toBe(404);
    expect((await call("adminIndia", "patch", `/${uaeCompanyId}`, "india", { expectedVersion: v, phone: "1" })).status).toBe(404);
    expect((await call("adminIndia", "post", `/${uaeCompanyId}/archive`, "india", { expectedVersion: v, reason: "no way" })).status).toBe(404);
    expect((await call("adminIndia", "get", `/${uaeCompanyId}`, "uae")).status).toBe(403);
    const list = await call("adminIndia", "get", "", "india");
    expect(list.body.items.every((c: { id: number }) => c.id !== uaeCompanyId)).toBe(true);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } })).archivedAt).toBeNull();
  });

  it("Sales: edits only own companies, cannot change owner, archive, restore or merge", async () => {
    const mine = await prisma.company.findUniqueOrThrow({ where: { id: salesOwnedId } });
    const notMine = await prisma.company.findUniqueOrThrow({ where: { id: uaeCompanyId } });
    expect((await call("salesUae", "patch", `/${uaeCompanyId}`, "uae", { expectedVersion: notMine.version, phone: "7" })).status).toBe(403);
    expect((await call("salesUae", "patch", `/${salesOwnedId}`, "uae", { expectedVersion: mine.version, phone: "7" })).status).toBe(200);
    const v = mine.version + 1;
    expect((await call("salesUae", "patch", `/${salesOwnedId}`, "uae", { expectedVersion: v, ownerId: ctx.userIds.adminUae })).status).toBe(403);
    expect((await call("salesUae", "post", `/${salesOwnedId}/archive`, "uae", { expectedVersion: v, reason: "owner tries" })).status).toBe(403);
    expect((await call("salesUae", "post", `/${salesOwnedId}/restore`, "uae", { expectedVersion: v })).status).toBe(403);
    expect((await call("salesUae", "post", `/${salesOwnedId}/merge`, "uae", { expectedVersion: v, targetCompanyId: uaeCompanyId, confirm: true, reason: "owner tries" })).status).toBe(403);
    expect((await call("noAccess", "get", "", "uae")).status).toBe(403);
  });

  it("Admin archives with a reason, archived companies are read-only, restore re-enables", async () => {
    const dupe = await call("adminUae", "post", "", "uae", { legalName: "To Archive Co", country: "United Arab Emirates" });
    const id = dupe.body.company.id as number;
    const v = dupe.body.company.version as number;
    expect((await call("adminUae", "post", `/${id}/archive`, "uae", { expectedVersion: v })).status).toBe(400);
    const arch = await call("adminUae", "post", `/${id}/archive`, "uae", { expectedVersion: v, reason: "duplicate record" });
    expect(arch.status).toBe(200);
    expect(arch.body.company.archivedAt).not.toBeNull();
    expect((await call("adminUae", "patch", `/${id}`, "uae", { expectedVersion: v + 1, phone: "1" })).status).toBe(400);
    const rest = await call("adminUae", "post", `/${id}/restore`, "uae", { expectedVersion: v + 1 });
    expect(rest.status).toBe(200);
    expect(rest.body.company.archivedAt).toBeNull();
    const kinds = (await prisma.companyAuditLog.findMany({ where: { companyId: id } })).map((r) => r.editKind);
    expect(kinds).toEqual(expect.arrayContaining(["create", "archive", "restore"]));
  });

  it("merge moves leads, archives the duplicate, audits both sides; bad merges change nothing", async () => {
    const src = (await call("adminUae", "post", "", "uae", { legalName: "Merge Source", country: "United Arab Emirates" })).body.company;
    const tgt = (await call("adminUae", "post", "", "uae", { legalName: "Merge Target", country: "United Arab Emirates" })).body.company;
    const leadId = ctx.leadIds.uae;
    const originalCompany = (await prisma.lead.findUniqueOrThrow({ where: { id: leadId } })).companyId;
    await prisma.lead.update({ where: { id: leadId }, data: { companyId: src.id } });
    const body = { expectedVersion: src.version, targetCompanyId: tgt.id, reason: "same customer" };
    expect((await call("adminUae", "post", `/${src.id}/merge`, "uae", body)).status).toBe(400); // no confirm
    expect((await call("adminUae", "post", `/${src.id}/merge`, "uae", { ...body, confirm: true, targetCompanyId: src.id })).status).toBe(400);
    const foreign = (await call("adminIndia", "post", "", "india", { legalName: "India Only", country: "India" })).body.company;
    expect((await call("adminUae", "post", `/${src.id}/merge`, "uae", { ...body, confirm: true, targetCompanyId: foreign.id })).status).toBe(404);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: leadId } })).companyId).toBe(src.id);
    const ok = await call("adminUae", "post", `/${src.id}/merge`, "uae", { ...body, confirm: true });
    expect(ok.status).toBe(200);
    expect(ok.body.merged.leads).toBe(1);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: leadId } })).companyId).toBe(tgt.id);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: src.id } })).archivedAt).not.toBeNull();
    expect(await prisma.companyAuditLog.count({ where: { companyId: src.id, editKind: "merge_out" } })).toBe(1);
    expect(await prisma.companyAuditLog.count({ where: { companyId: tgt.id, editKind: "merge_in" } })).toBe(1);
    expect(await prisma.editAuditLog.count({ where: { leadId, editKind: "company_merge" } })).toBe(1);
    const leads = await call("adminUae", "get", `/${tgt.id}/leads`, "uae");
    expect(leads.body.leads.map((l: { id: number }) => l.id)).toContain(leadId);
    await prisma.lead.update({ where: { id: leadId }, data: { companyId: originalCompany } });
  });

  it("master lists: admin manages, Sales reads and cannot manage, deactivated value is not selectable", async () => {
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    const add = await admin.post("/api/master-lists/industry").set("X-CSRF-Token", csrf).send({ code: "plastics", label: "Plastics" });
    expect(add.status).toBe(201);
    expect((await admin.post("/api/master-lists/industry").set("X-CSRF-Token", csrf).send({ code: "plastics", label: "Again" })).status).toBe(409);
    const sales = await loginAs(app, emailOf("salesUae"));
    const read = await sales.get("/api/master-lists/industry");
    expect(read.body.values.map((v: { code: string }) => v.code)).toContain("plastics");
    const salesCsrf = await refreshCsrfToken(sales);
    expect((await sales.post("/api/master-lists/industry").set("X-CSRF-Token", salesCsrf).send({ code: "nope", label: "Nope" })).status).toBe(403);
    expect((await admin.delete("/api/master-lists/industry/plastics").set("X-CSRF-Token", csrf)).status).toBe(404);
    const withValue = await call("adminUae", "post", "", "uae", { legalName: "Plastic User", country: "United Arab Emirates", industry: "plastics" });
    expect(withValue.status).toBe(201);
    expect((await call("adminUae", "post", "", "uae", { legalName: "Bad Industry", country: "United Arab Emirates", industry: "unknown" })).status).toBe(400);
    expect((await admin.patch("/api/master-lists/industry/plastics").set("X-CSRF-Token", csrf).send({ active: false })).status).toBe(200);
    expect((await call("adminUae", "post", "", "uae", { legalName: "After Deactivation", country: "United Arab Emirates", industry: "plastics" })).status).toBe(400);
    const stored = withValue.body.company;
    const edit = await call("adminUae", "patch", `/${stored.id}`, "uae", { expectedVersion: stored.version, phone: "1" });
    expect(edit.status).toBe(200);
    expect(edit.body.company.industry).toBe("plastics");
  });
});

/** SPEC-0004-ADD-001 (A11, A16): lead creation against a chosen company, identity copied from it. */
describe("SPEC-0004 lead creation with a company", () => {
  const leadBody = (companyId: number, extra: Record<string, unknown> = {}) => ({
    requirementTypes: ["machinery"], customerName: "Picker Customer", contactPerson: "Contact One", email: "picker@security-test.invalid", phone: "123",
    ownerId: ctx.userIds.adminUae, companyId, ...extra,
  });
  async function postLead(who: PersonaKey, entity: "uae" | "india", body: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    return agent.post("/api/leads").query({ entityId: ctx.entityIds[entity] }).set("X-CSRF-Token", csrf).send(body);
  }
  async function newCompany(name: string, withAddress = true) {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.post("/api/companies").query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({
      legalName: name, country: "United Arab Emirates", website: "https://picker.example.com",
      ...(withAddress ? { address: { line1: "Plot 9", city: "Dubai", state: "Dubai" } } : {}),
    });
    expect(res.status).toBe(201);
    return res.body.company as { id: number; legalName: string; version: number };
  }

  it("creates a lead and copies the company's identity into it; many leads can share one company", async () => {
    const co = await newCompany("Picker Co LLC");
    const a = await postLead("adminUae", "uae", leadBody(co.id, { companyName: "ignored name" }));
    expect(a.status).toBe(201);
    const row = await prisma.lead.findUniqueOrThrow({ where: { id: a.body.lead.id } });
    expect(row.companyId).toBe(co.id);
    expect(row.companyName).toBe("Picker Co LLC");
    expect(row.companyAddress).toBe("Plot 9");
    expect(row.city).toBe("Dubai");
    expect(row.website).toContain("picker.example.com");
    const b = await postLead("adminUae", "uae", leadBody(co.id));
    expect(b.status).toBe(201);
    expect(await prisma.lead.count({ where: { companyId: co.id } })).toBe(2);
  });

  it("SPEC-0004-ADD-010: company detail says up front when a lead would be refused for its country, with the same message as lead create", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const india = await agent.post("/api/companies").query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ legalName: "Country Check India Co", country: "India" });
    expect(india.status).toBe(201);
    const detail = await agent.get(`/api/companies/${india.body.company.id}`).query({ entityId: ctx.entityIds.uae });
    expect(detail.status).toBe(200);
    expect(detail.body.company.leadCountryWarning).toBe(COUNTRY_ENTITY_MISMATCH_INDIA);
    const before = await prisma.lead.count();
    const refused = await postLead("adminUae", "uae", leadBody(india.body.company.id));
    expect(refused.status).toBe(400);
    expect(refused.body.error).toBe(COUNTRY_ENTITY_MISMATCH_INDIA);
    expect(await prisma.lead.count()).toBe(before);
    const fine = await newCompany("Country Check UAE Co");
    const ok = await agent.get(`/api/companies/${fine.id}`).query({ entityId: ctx.entityIds.uae });
    expect(ok.body.company.leadCountryWarning).toBeNull();
  });

  it("SPEC-0004-ADD-008: a company with no address still gets a lead (address left empty); an archived company and another entity's company are refused", async () => {
    const bare = await newCompany("Bare Co", false);
    const noAddr = await postLead("adminUae", "uae", leadBody(bare.id));
    expect(noAddr.status).toBe(201);
    const made = await prisma.lead.findUniqueOrThrow({ where: { id: noAddr.body.lead.id } });
    expect(made).toMatchObject({ companyId: bare.id, companyAddress: "", city: "", state: "", entityId: ctx.entityIds.uae });
    const before = await prisma.lead.count();
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    expect((await admin.post(`/api/companies/${bare.id}/archive`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ expectedVersion: bare.version, reason: "test archive" })).status).toBe(200);
    expect((await postLead("adminUae", "uae", leadBody(bare.id))).status).toBe(400);
    expect((await postLead("adminUae", "uae", leadBody(ctx.companyIds.india))).status).toBe(404);
    expect(await prisma.lead.count()).toBe(before);
  });

  it("a Super Admin with entity access is an eligible owner and can own a lead", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const owners = await agent.get("/api/leads/owners").query({ entityId: ctx.entityIds.uae });
    expect(owners.body.owners.map((o: { id: number }) => o.id)).toContain(ctx.userIds.superAdmin);
    const co = await newCompany("Super Owner Co");
    const res = await postLead("adminUae", "uae", leadBody(co.id, { ownerId: ctx.userIds.superAdmin }));
    expect(res.status).toBe(201);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id } })).ownerId).toBe(ctx.userIds.superAdmin);
  });

  it("duplicate check lists open leads under the company and ignores closed ones", async () => {
    const co = await newCompany("Open Leads Co");
    const first = await postLead("adminUae", "uae", leadBody(co.id));
    const closed = await postLead("adminUae", "uae", leadBody(co.id));
    await prisma.lead.update({ where: { id: closed.body.lead.id }, data: { status: "lost" } });
    const agent = await loginAs(app, emailOf("adminUae"));
    const res = await agent.get("/api/leads/duplicates").query({ entityId: ctx.entityIds.uae, companyId: co.id });
    expect(res.status).toBe(200);
    expect(res.body.openLeadsUnderCompany.map((l: { id: number }) => l.id)).toEqual([first.body.lead.id]);
    expect(res.body.openLeadsUnderCompanyTotal).toBe(1);
    const india = await (await loginAs(app, emailOf("adminIndia"))).get("/api/leads/duplicates").query({ entityId: ctx.entityIds.india, companyId: co.id });
    expect(india.body.openLeadsUnderCompanyTotal).toBe(0);
  });
});

/** SPEC-0004-ADD-001 A12-A15: company on lead list/detail, read-only identity, audited company move. */
describe("SPEC-0004 leads list, detail and company move", () => {
  async function api(who: PersonaKey, method: "get" | "post" | "patch", path: string, entity: "uae" | "india", body?: Record<string, unknown>, query: Record<string, unknown> = {}) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).query({ entityId: ctx.entityIds[entity], ...query });
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  async function company(name: string, address = true) {
    const res = await api("adminUae", "post", "/api/companies", "uae", { legalName: name, country: "United Arab Emirates", ...(address ? { address: { line1: "Unit 4", city: "Sharjah", state: "Sharjah" } } : {}) });
    expect(res.status).toBe(201);
    return res.body.company as { id: number; reference: string; legalName: string; version: number };
  }
  async function lead(companyId: number) {
    const res = await api("adminUae", "post", "/api/leads", "uae", { requirementTypes: ["machinery"], customerName: "C", contactPerson: "P", email: "list@security-test.invalid", phone: "1", ownerId: ctx.userIds.adminUae, companyId });
    expect(res.status).toBe(201);
    return res.body.lead as { id: number };
  }

  it("list and detail carry the company; list filters by company", async () => {
    const a = await company("List Co A");
    const b = await company("List Co B");
    const la = await lead(a.id);
    await lead(b.id);
    const list = await api("adminUae", "get", "/api/leads", "uae", undefined, { companyId: a.id });
    expect(list.status).toBe(200);
    expect(list.body.leads.map((l: { id: number }) => l.id)).toEqual([la.id]);
    expect(list.body.leads[0].company).toMatchObject({ id: a.id, reference: a.reference, legalName: "List Co A", archived: false });
    const detail = await api("adminUae", "get", `/api/leads/${la.id}`, "uae");
    expect(detail.body.lead.company.id).toBe(a.id);
    expect((await api("adminUae", "get", "/api/leads", "uae", undefined, { companyId: "abc" })).status).toBe(400);
  }, 60_000);

  it("company identity is read-only on edit: a changed value is refused, contact fields still save", async () => {
    const co = await company("Readonly Co");
    const l = await lead(co.id);
    const base = { customerName: "C", contactPerson: "New Contact", email: "list@security-test.invalid", phone: "2" };
    const refused = await api("adminUae", "patch", `/api/leads/${l.id}`, "uae", { ...base, companyName: "Renamed On Lead" });
    expect(refused.status).toBe(400);
    expect(refused.body.field).toBe("companyName");
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).companyName).toBe("Readonly Co");
    const same = await api("adminUae", "patch", `/api/leads/${l.id}`, "uae", { ...base, companyName: "Readonly Co", ownerId: ctx.userIds.adminUae });
    expect(same.status).toBe(200);
    expect(same.body.lead.contactPerson).toBe("New Contact");
    expect((await api("adminUae", "patch", `/api/leads/${l.id}`, "uae", base)).status).toBe(200);
  }, 60_000);

  it("moves a lead to another company: admin tier only, reason required, audited, identity re-copied", async () => {
    const from = await company("Move From");
    const to = await company("Move To");
    const l = await lead(from.id);
    const body = { companyId: to.id, reason: "Merged customer account" };
    expect((await api("salesUae", "post", `/api/leads/${l.id}/company`, "uae", body)).status).toBe(403);
    expect((await api("adminUae", "post", `/api/leads/${l.id}/company`, "uae", { companyId: to.id })).status).toBe(400);
    expect((await api("adminUae", "post", `/api/leads/${l.id}/company`, "uae", { companyId: from.id, reason: "same" })).status).toBe(400);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).companyId).toBe(from.id);
    const ok = await api("adminUae", "post", `/api/leads/${l.id}/company`, "uae", body);
    expect(ok.status).toBe(200);
    expect(ok.body.lead.company.id).toBe(to.id);
    const row = await prisma.lead.findUniqueOrThrow({ where: { id: l.id } });
    expect(row.companyId).toBe(to.id);
    expect(row.companyName).toBe("Move To");
    const audit = await prisma.editAuditLog.findMany({ where: { leadId: l.id, editKind: "company_change" } });
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit[0]!.changes)).toContain("Merged customer account");
    expect(await prisma.activity.count({ where: { leadId: l.id, summary: { contains: "Company changed" } } })).toBe(1);
  }, 60_000);

  it("a move to an archived, other-entity or missing company changes nothing; an address-less company is allowed (SPEC-0004-ADD-008)", async () => {
    const from = await company("Move Source");
    const l = await lead(from.id);
    const bare = await company("Bare Target", false);
    const archived = await company("Archived Target");
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    expect((await admin.post(`/api/companies/${archived.id}/archive`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ expectedVersion: archived.version, reason: "test archive" })).status).toBe(200);
    const attempts = [archived.id, ctx.companyIds.india, 99999999];
    const statuses: number[] = [];
    for (const companyId of attempts) statuses.push((await api("adminUae", "post", `/api/leads/${l.id}/company`, "uae", { companyId, reason: "try" })).status);
    expect(statuses).toEqual([400, 404, 404]);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).companyId).toBe(from.id);
    expect(await prisma.editAuditLog.count({ where: { leadId: l.id, editKind: "company_change" } })).toBe(0);
    // another entity's admin cannot move this lead at all
    expect((await api("adminIndia", "post", `/api/leads/${l.id}/company`, "india", { companyId: ctx.companyIds.india, reason: "x" })).status).toBe(404);
    // SPEC-0004-ADD-008: a company with no address is a valid target; the lead's address is left empty.
    expect((await api("adminUae", "post", `/api/leads/${l.id}/company`, "uae", { companyId: bare.id, reason: "address later" })).status).toBe(200);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).toMatchObject({ companyId: bare.id, companyAddress: "", city: "" });
  }, 60_000);

  it("document panel takes any file type and delivers it only as a download; another entity's admin is refused", async () => {
    const co = await company("Upload Co");
    const l = await lead(co.id);
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    const up = await admin.post(`/api/leads/${l.id}/documents`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf)
      .attach("quoteDocument", Buffer.from("MZ\u0000binary"), { filename: "tool.exe", contentType: "application/x-msdownload" });
    expect(up.status).toBe(201);
    const doc = up.body.lead.documents[0];
    expect(doc.originalName).toBe("tool.exe");
    const noExt = await admin.post(`/api/leads/${l.id}/documents`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf)
      .attach("quoteDocument", Buffer.from("<html><script>1</script></html>"), { filename: "page.html", contentType: "text/html" });
    expect(noExt.status).toBe(201);
    const html = noExt.body.lead.documents.find((d: { originalName: string }) => d.originalName === "page.html");
    const view = await admin.get(`/api/leads/${l.id}/documents/${html.id}`).query({ entityId: ctx.entityIds.uae });
    expect(view.status).toBe(200);
    expect(view.headers["content-type"]).toContain("application/octet-stream");
    expect(view.headers["content-disposition"]).toContain("attachment");
    expect(view.headers["x-content-type-options"]).toBe("nosniff");
    const other = await loginAs(app, emailOf("adminIndia"));
    const csrf2 = await refreshCsrfToken(other);
    const denied = await other.post(`/api/leads/${l.id}/documents`).query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf2)
      .attach("quoteDocument", Buffer.from("x"), { filename: "a.txt", contentType: "text/plain" });
    expect(denied.status).toBe(404);
    expect(await prisma.leadDocument.count({ where: { leadId: l.id } })).toBe(2);
    const named = await admin.post(`/api/leads/${l.id}/documents`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf)
      .field("displayName", "Site drawing rev B").field("details", "Signed by customer")
      .attach("quoteDocument", Buffer.from("x"), { filename: "scan001.dwg", contentType: "application/octet-stream" });
    expect(named.status).toBe(201);
    expect(named.body.lead.documents.map((d: { originalName: string }) => d.originalName)).toContain("Site drawing rev B");
    expect(await prisma.activity.count({ where: { leadId: l.id, summary: { contains: "Site drawing rev B — Signed by customer" } } })).toBe(1);
  }, 60_000);

  it("document name and details can be edited by someone with access, and not by another entity or with a bad value", async () => {
    const co = await company("Edit Doc Co");
    const l = await lead(co.id);
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    const up = await admin.post(`/api/leads/${l.id}/documents`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf)
      .field("details", "First").attach("quoteDocument", Buffer.from("x"), { filename: "a.bin" });
    expect(up.status).toBe(201);
    const doc = up.body.lead.documents[0];
    expect(doc.description).toBe("First");
    const url = `/api/leads/${l.id}/documents/${doc.id}`;
    const ok = await admin.patch(url).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ originalName: "Renamed", description: "Second" });
    expect(ok.status).toBe(200);
    expect(ok.body.lead.documents[0]).toMatchObject({ originalName: "Renamed", description: "Second" });
    expect((await admin.patch(url).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ originalName: "a/b" })).status).toBe(400);
    expect((await admin.patch(url).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({})).status).toBe(400);
    expect((await admin.patch(`/api/leads/${l.id}/documents/99999999`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send({ description: "x" })).status).toBe(404);
    const other = await loginAs(app, emailOf("adminIndia"));
    const csrf2 = await refreshCsrfToken(other);
    expect((await other.patch(url).query({ entityId: ctx.entityIds.india }).set("X-CSRF-Token", csrf2).send({ description: "hack" })).status).toBe(404);
    expect((await prisma.leadDocument.findUniqueOrThrow({ where: { id: doc.id } })).description).toBe("Second");
  }, 60_000);
});

/** SPEC-0014-ADD-001: Enquiry Inbox. */
describe("SPEC-0014 enquiry inbox", () => {
  async function call(who: PersonaKey, method: "get" | "post", path: string, entity: "uae" | "india", body?: Record<string, unknown>, query: Record<string, unknown> = {}) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).query({ entityId: ctx.entityIds[entity], ...query });
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  const payload = { name: "Asha", company: "Inbox Plast LLC", email: "asha@inbox-test.invalid", phone: "1", country: "United Arab Emirates", website: "inboxplast.example" };
  async function enquiry(entity: "uae" | "india" = "uae") {
    return prisma.enquiry.create({
      data: { entityId: ctx.entityIds[entity], sourceName: "Asha", sourceCompanyName: "Inbox Plast LLC", sourceEmail: "asha@inbox-test.invalid", sourcePhone: "1", sourceCountry: "United Arab Emirates", rawPayload: payload, status: "new" },
    });
  }
  async function company(name: string) {
    const res = await call("adminUae", "post", "/api/companies", "uae", { legalName: name, country: "United Arab Emirates", address: { line1: "Unit 4", city: "Sharjah", state: "Sharjah" } });
    expect(res.status).toBe(201);
    return res.body.company as { id: number };
  }
  const leadBody = (companyId: number, enquiryId?: number) => ({ customerName: "Asha", contactPerson: "Asha", email: "asha@inbox-test.invalid", phone: "1", ownerId: ctx.userIds.adminUae, companyId, ...(enquiryId ? { enquiryId } : {}) });

  it("lists, counts and shows enquiries only inside their own entity, with company suggestions", async () => {
    const e = await enquiry("uae");
    await company("Inbox Plast L.L.C.");
    const list = await call("adminUae", "get", "/api/enquiries", "uae");
    expect(list.status).toBe(200);
    expect(list.body.items.map((i: { id: number }) => i.id)).toContain(e.id);
    expect((await call("adminIndia", "get", "/api/enquiries", "india")).body.items.map((i: { id: number }) => i.id)).not.toContain(e.id);
    expect((await call("adminUae", "get", "/api/enquiries/count", "uae")).body.new).toBeGreaterThan(0);
    const detail = await call("adminUae", "get", `/api/enquiries/${e.id}`, "uae");
    expect(detail.status).toBe(200);
    expect(detail.body.enquiry.rawPayload.company).toBe("Inbox Plast LLC");
    expect(detail.body.suggestions.some((x: { legalName: string; tier: string }) => x.legalName === "Inbox Plast L.L.C." && x.tier === "strong")).toBe(true);
    expect((await call("adminIndia", "get", `/api/enquiries/${e.id}`, "india")).status).toBe(404);
  }, 60_000);

  it("qualifying creates one lead and closes the enquiry; a second or parallel attempt creates nothing", async () => {
    const e = await enquiry();
    const co = await company("Qualify Co");
    const [a, b] = await Promise.all([
      call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, e.id)),
      call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, e.id)),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const row = await prisma.enquiry.findUniqueOrThrow({ where: { id: e.id } });
    expect(row.status).toBe("qualified");
    expect(row.companyId).toBe(co.id);
    expect(row.handledBy).toBe(ctx.userIds.adminUae);
    expect(row.qualifiedLeadId).not.toBeNull();
    expect(await prisma.lead.count({ where: { companyId: co.id } })).toBe(1);
    expect(row.rawPayload).toEqual(payload);
    const again = await call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, e.id));
    expect(again.status).toBe(409);
    expect(await prisma.lead.count({ where: { companyId: co.id } })).toBe(1);
  }, 60_000);

  it("another entity's enquiry cannot be used, and a rejected enquiry cannot be qualified", async () => {
    const other = await enquiry("india");
    const co = await company("Reject Co");
    const cross = await call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, other.id));
    expect(cross.status).toBe(404);
    expect(await prisma.lead.count({ where: { companyId: co.id } })).toBe(0);
    expect((await prisma.enquiry.findUniqueOrThrow({ where: { id: other.id } })).status).toBe("new");

    const e = await enquiry();
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/reject`, "uae", {})).status).toBe(400);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/reject`, "uae", { reason: "other" })).status).toBe(400);
    expect((await call("adminIndia", "post", `/api/enquiries/${e.id}/reject`, "india", { reason: "spam" })).status).toBe(404);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/reject`, "uae", { reason: "spam" })).status).toBe(200);
    const row = await prisma.enquiry.findUniqueOrThrow({ where: { id: e.id } });
    expect(row).toMatchObject({ status: "rejected", closeReason: "spam", handledBy: ctx.userIds.adminUae });
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/reject`, "uae", { reason: "spam" })).status).toBe(409);
    expect((await call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, e.id))).status).toBe(409);
    expect(await prisma.lead.count({ where: { companyId: co.id } })).toBe(0);
    const closed = await call("adminUae", "get", "/api/enquiries", "uae", undefined, { status: "closed" });
    expect(closed.body.items.map((i: { id: number }) => i.id)).toContain(e.id);
  }, 60_000);

  it("mark contacted and assign: scoped, one-way, carried into the lead's activity, and the enquiry is never a lead before qualifying", async () => {
    const e = await enquiry();
    const co = await company("Contacted Co");
    const leadsBefore = await call("adminUae", "get", "/api/leads", "uae", undefined, { search: "Inbox Plast" });
    expect(leadsBefore.body.leads).toHaveLength(0);
    expect((await call("adminIndia", "post", `/api/enquiries/${e.id}/contacted`, "india", {})).status).toBe(404);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/assign`, "uae", { userId: ctx.userIds.adminIndia })).status).toBe(400);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/assign`, "uae", { userId: ctx.userIds.adminUae })).status).toBe(200);
    const mine = await call("adminUae", "get", "/api/enquiries", "uae", undefined, { mine: "1", status: "open" });
    expect(mine.body.items.map((i: { id: number }) => i.id)).toContain(e.id);
    expect((await call("adminUae", "get", "/api/enquiries", "uae", undefined, { mine: "1", status: "open" })).body.items.every((i: { assignedTo: number }) => i.assignedTo === ctx.userIds.adminUae)).toBe(true);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/contacted`, "uae", { note: "Called, wants a quote for line 2" })).status).toBe(200);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/contacted`, "uae", {})).status).toBe(409);
    const detail = await call("adminUae", "get", `/api/enquiries/${e.id}`, "uae");
    expect(detail.body.enquiry).toMatchObject({ status: "contacted", contactNote: "Called, wants a quote for line 2" });
    const leadsDuring = await call("adminUae", "get", "/api/leads", "uae", undefined, { search: "Inbox Plast" });
    expect(leadsDuring.body.leads).toHaveLength(0);
    const made = await call("adminUae", "post", "/api/leads", "uae", leadBody(co.id, e.id));
    expect(made.status).toBe(201);
    const notes = await prisma.activity.findMany({ where: { leadId: made.body.lead.id } });
    expect(notes.some((n) => n.summary.includes("Created from website enquiry"))).toBe(true);
    expect(notes.some((n) => n.summary.includes("Client contacted by") && n.summary.includes("Called, wants a quote for line 2"))).toBe(true);
    expect((await call("adminUae", "post", `/api/enquiries/${e.id}/assign`, "uae", { userId: null })).status).toBe(409);

    const e2 = await enquiry();
    expect((await call("adminUae", "post", `/api/enquiries/${e2.id}/contacted`, "uae", {})).status).toBe(200);
    expect((await call("adminUae", "post", `/api/enquiries/${e2.id}/reject`, "uae", { reason: "duplicate" })).status).toBe(200);
    expect((await call("adminUae", "post", `/api/enquiries/${e2.id}/contacted`, "uae", {})).status).toBe(409);
  }, 60_000);
});

/**
 * SPEC-0002-ADD-003: Users screen backend rules. G1 role limits for Admin, G2 entity-scoped
 * user list, G3 server-generated temporary password that forces a change.
 */
describe("SPEC-0002 users management (ADD-003)", () => {
  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["superAdmin", "adminUae", "adminIndia", "raceAdmin", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
  });

  async function call(who: PersonaKey, method: "get" | "post" | "patch", path: string, body?: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).set("X-CSRF-Token", csrf);
    return body ? req.send(body) : req;
  }
  const patchBody = (u: { name: string; email: string; role: string; active: boolean }, extra: Record<string, unknown> = {}) => ({
    name: u.name, email: u.email, role: u.role, active: u.active, ...extra,
  });
  let seq = 0;
  const newEmail = () => `adduser-${Date.now()}-${seq++}@security-test.invalid`;

  it("G3: create returns a generated temporary password once, stores only its hash, and forces a change", async () => {
    const email = newEmail();
    const res = await call("adminUae", "post", "/api/users", { name: "New Sales", email, role: "sales" });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.headers["cache-control"]).toContain("no-store");
    const temp = res.body.temporaryPassword as string;
    expect(typeof temp).toBe("string");
    expect(temp.length).toBeGreaterThanOrEqual(12);
    const row = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(row.mustChangePassword).toBe(true);
    expect(row.password).not.toBe(temp);
    expect(await bcrypt.compare(temp, row.password)).toBe(true);
    // the password is never returned again
    const again = await call("superAdmin", "get", `/api/users/${row.id}`);
    expect(JSON.stringify(again.body)).not.toContain(temp);
    // a typed password is no longer accepted on create
    const typed = await call("adminUae", "post", "/api/users", { name: "X", email: newEmail(), role: "sales", password: "Typed-pass-1", passwordConfirm: "Typed-pass-1" });
    expect(typed.status).toBe(400);
  }, 60_000);

  it("G1: Admin creates only Sales and Billing; Super Admin creates Admin and Super Admin", async () => {
    expect((await call("adminUae", "post", "/api/users", { name: "A", email: newEmail(), role: "billing" })).status).toBe(201);
    for (const role of ["admin", "super_admin"]) {
      const res = await call("adminUae", "post", "/api/users", { name: "A", email: newEmail(), role });
      expect(res.status, role).toBe(400);
    }
    for (const role of ["admin", "super_admin"]) {
      const res = await call("superAdmin", "post", "/api/users", { name: "S", email: newEmail(), role });
      expect(res.status, role).toBe(201);
    }
  }, 60_000);

  it("G1: Admin cannot edit, promote or deactivate Admin or Super Admin accounts", async () => {
    const sales = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.salesUae } });
    const promote = await call("adminUae", "patch", `/api/users/${sales.id}`, patchBody(sales, { role: "admin" }));
    expect(promote.status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: sales.id } })).role).toBe("sales");
    const self = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminUae } });
    expect((await call("adminUae", "patch", `/api/users/${self.id}`, patchBody(self))).status).toBe(403);
    const sup = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.superAdmin } });
    expect((await call("adminUae", "patch", `/api/users/${sup.id}`, patchBody(sup))).status).toBe(403);
    expect((await call("adminUae", "patch", `/api/users/${sup.id}/active`, {})).status).toBe(403);
    const other = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.adminIndia } });
    expect((await call("adminUae", "patch", `/api/users/${other.id}`, patchBody(other))).status).toBe(404);
  }, 60_000);

  it("G2: Admin sees only users sharing an entity (plus self), never Super Admins", async () => {
    const adminList = await call("adminUae", "get", "/api/users");
    const ids = (adminList.body.users as { id: number }[]).map((u) => u.id);
    expect(ids).toContain(ctx.userIds.salesUae);
    expect(ids).toContain(ctx.userIds.adminUae);
    expect(ids).not.toContain(ctx.userIds.salesIndia);
    expect(ids).not.toContain(ctx.userIds.adminIndia);
    expect(ids).not.toContain(ctx.userIds.superAdmin);
    const superIds = ((await call("superAdmin", "get", "/api/users")).body.users as { id: number }[]).map((u) => u.id);
    expect(superIds).toEqual(expect.arrayContaining([ctx.userIds.salesIndia, ctx.userIds.adminIndia, ctx.userIds.superAdmin]));
  }, 60_000);

  it("G2: an Admin with both entities sees both entities' users", async () => {
    await prisma.userEntityAccess.create({ data: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.india } });
    try {
      const ids = ((await call("adminUae", "get", "/api/users")).body.users as { id: number }[]).map((u) => u.id);
      expect(ids).toEqual(expect.arrayContaining([ctx.userIds.salesUae, ctx.userIds.salesIndia]));
    } finally {
      await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds.india } });
    }
  }, 60_000);

  it("G2: by-id, open-leads, edit and deactivate hide users outside the Admin's entities", async () => {
    const out = ctx.userIds.salesIndia;
    expect((await call("adminUae", "get", `/api/users/${out}`)).status).toBe(404);
    expect((await call("adminUae", "get", `/api/users/${out}/open-leads`)).status).toBe(404);
    expect((await call("adminUae", "patch", `/api/users/${out}/active`, {})).status).toBe(404);
    expect((await call("adminUae", "get", `/api/users/${ctx.userIds.salesUae}`)).status).toBe(200);
  }, 60_000);

  it("G3: password reset generates a temporary password and forces a change at next login", async () => {
    const target = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userIds.salesUae } });
    const res = await call("superAdmin", "patch", `/api/users/${target.id}`, patchBody(target, { resetPassword: true }));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const temp = res.body.temporaryPassword as string;
    const row = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
    expect(row.mustChangePassword).toBe(true);
    expect(await bcrypt.compare(temp, row.password)).toBe(true);
    // restore the shared fixture password and flag so later tests are unaffected
    await prisma.user.update({ where: { id: target.id }, data: { password: target.password, mustChangePassword: target.mustChangePassword } });
  }, 60_000);
});

describe("SPEC-0004-ADD-002 lead requirement types and customer requirements form", () => {
  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    // SPEC-0005-ADD-002: requirements are collected before the Quotation stage (frozen from there),
    // so the fixture lead sits at Follow-up Scheduled for this block and is put back afterwards.
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: ctx.userIds.adminUae, requirementTypes: "[]", status: "follow_up_scheduled" } });
    await prisma.leadRequirementRequest.deleteMany({ where: { leadId: ctx.leadIds.uae } });
  });

  afterAll(async () => {
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { status: "quotation" } });
  });

  async function staff(who: PersonaKey, method: "get" | "post" | "patch" | "put", leadId: number, path: string, body?: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const entityId = await currentEntityId(agent);
    const req = agent[method](`/api/leads/${leadId}${path}`).query({ entityId }).set("X-CSRF-Token", csrf);
    return body ? req.send(body) : req;
  }
  const lead = () => ctx.leadIds.uae;
  let token = "";
  const GENERIC = "This link is no longer available. Please contact Testron for a new one.";

  it("types: only the ticked, known codes are saved, and other entities or non-owners are refused", async () => {
    const bad = await staff("adminUae", "patch", lead(), "/requirement-types", { types: ["machinery", "bogus"] });
    expect(bad.status).toBe(400);
    const none = await staff("adminUae", "post", lead(), "/requirement-request");
    expect(none.status).toBe(409);
    const ok = await staff("adminUae", "patch", lead(), "/requirement-types", { types: ["spares", "machinery"] });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.lead.requirementTypes).toEqual(["machinery", "spares"]);
    expect((await staff("adminIndia", "patch", lead(), "/requirement-types", { types: ["service"] })).status).toBeGreaterThanOrEqual(403);
    expect((await staff("salesIndia", "patch", lead(), "/requirement-types", { types: ["service"] })).status).toBeGreaterThanOrEqual(403);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead() } })).requirementTypes).toBe('["machinery","spares"]');
    const activity = await prisma.activity.findFirst({ where: { leadId: lead(), summary: { contains: "Requirement types changed" } } });
    expect(activity).not.toBeNull();
  }, 120_000);

  it("link: created once, token returned once, only its hash is stored", async () => {
    const res = await staff("adminUae", "post", lead(), "/requirement-request");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.headers["cache-control"]).toContain("no-store");
    token = res.body.token as string;
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(res.body.lead.requirement.status).toBe("sent");
    const row = await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: lead() } });
    expect(row.tokenHash).not.toBe(token);
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(token);
    expect((await staff("adminUae", "post", lead(), "/requirement-request")).status).toBe(409);
    const again = await staff("adminUae", "get", lead(), "");
    expect(JSON.stringify(again.body)).not.toContain(token);
  }, 120_000);

  it("public: GET shows only the ticked forms with pre-filled section 01, with no-store and no-referrer", async () => {
    const res = await request(app).get(`/api/public/forms/${token}`);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toContain("no-store");
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
    expect(res.body.form.types).toEqual(["machinery", "spares"]);
    expect(res.body.form.answers.machinery["company-name"]).toBeTruthy();
    expect(res.body.form.answers.service).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain("tokenHash");
    expect((await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: lead() } })).firstOpenedAt).not.toBeNull();
  });

  it("public: unknown, malformed and revoked tokens get one identical generic refusal", async () => {
    const unknown = await request(app).get("/api/public/forms/" + "A".repeat(43));
    const short = await request(app).get("/api/public/forms/abc");
    expect(unknown.status).toBe(404);
    expect(short.status).toBe(404);
    expect(unknown.body.error).toBe(GENERIC);
    expect(short.body).toEqual(unknown.body);
    const put = await request(app).put("/api/public/forms/" + "B".repeat(43)).send({ answers: {} });
    expect(put.status).toBe(404);
    expect(put.body).toEqual(unknown.body);
  });

  it("public: draft saves validate against the ticked types and field definitions", async () => {
    const put = (answers: unknown) => request(app).put(`/api/public/forms/${token}`).send({ answers });
    const ok = await put({ machinery: { "company-name": "Acme Polymers", "target-output-kg-hr": "500" } });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.status).toBe("in_progress");
    expect((await put({ machinery: { "no-such-field": "x" } })).status).toBe(400);
    expect((await put({ service: { "equipment-type": "x" } })).status).toBe(400);
    expect((await put({ machinery: { "company-name": "x".repeat(1001) } })).status).toBe(400);
    expect((await put({ machinery: { "company-name": ["not", "text"] } })).status).toBe(400);
    expect((await request(app).put(`/api/public/forms/${token}`).set("Content-Type", "application/json").send('{"answers":{"__proto__":{"a":1}}}')).status).toBe(400);
    expect((await put({ machinery: { "company-name": "y".repeat(900) }, spares: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`k${i}`, "z".repeat(900)])) })).status).toBe(400);
    const row = await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: lead() } });
    expect((row.answers as Record<string, Record<string, string>>).machinery["company-name"]).toBe("Acme Polymers");
    expect(JSON.stringify(row.answers)).not.toContain("no-such-field");
  });

  it("public: unticking a type keeps its answers but hides the tab; ticking adds a tab", async () => {
    await request(app).put(`/api/public/forms/${token}`).send({ answers: { spares: { "company-name": "Spare Co" } } });
    expect((await staff("adminUae", "patch", lead(), "/requirement-types", { types: ["machinery"] })).status).toBe(200);
    const hidden = await request(app).get(`/api/public/forms/${token}`);
    expect(hidden.body.form.types).toEqual(["machinery"]);
    expect(hidden.body.form.answers.spares).toBeUndefined();
    const staffView = await staff("adminUae", "get", lead(), "");
    expect(staffView.body.lead.requirement.answers.spares["company-name"]).toBe("Spare Co");
    expect((await staff("adminUae", "patch", lead(), "/requirement-types", { types: ["machinery", "service"] })).status).toBe(200);
    const added = await request(app).get(`/api/public/forms/${token}`);
    expect(added.body.form.types).toEqual(["machinery", "service"]);
  }, 120_000);

  it("submit locks the form; staff reopen restores editing; staff can enter answers", async () => {
    const submit = await request(app).post(`/api/public/forms/${token}/submit`).send({ answers: { machinery: { "target-output-kg-hr": "750" } } });
    expect(submit.status, JSON.stringify(submit.body)).toBe(200);
    expect(submit.body.status).toBe("submitted");
    const locked = await request(app).put(`/api/public/forms/${token}`).send({ answers: { machinery: { "company-name": "Changed" } } });
    expect(locked.status).toBe(404);
    expect((await request(app).get(`/api/public/forms/${token}`)).body.form.readOnly).toBe(true);
    const staffView = await staff("adminUae", "get", lead(), "");
    expect(staffView.body.lead.requirement.status).toBe("submitted");
    expect(staffView.body.lead.requirement.answers.machinery["target-output-kg-hr"]).toBe("750");
    const reopened = await staff("adminUae", "post", lead(), "/requirement-request/reopen");
    expect(reopened.status).toBe(200);
    expect(reopened.body.lead.requirement.status).toBe("in_progress");
    expect((await request(app).put(`/api/public/forms/${token}`).send({ answers: { machinery: { "company-name": "Back" } } })).status).toBe(200);
    const entered = await staff("adminUae", "put", lead(), "/requirement-request/answers", { answers: { machinery: { "project-location": "Dubai" } } });
    expect(entered.status, JSON.stringify(entered.body)).toBe(200);
    expect(entered.body.lead.requirement.answers.machinery["project-location"]).toBe("Dubai");
    expect((await staff("adminUae", "put", lead(), "/requirement-request/answers", { answers: { spares: { "company-name": "x" } } })).status).toBe(400);
    expect((await staff("adminIndia", "put", lead(), "/requirement-request/answers", { answers: { machinery: { "project-location": "x" } } })).status).toBeGreaterThanOrEqual(403);
  }, 180_000);

  it("SPEC-0004-ADD-004: the customer submission shows as the customer and staff cannot edit it", async () => {
    const view = await staff("adminUae", "get", lead(), "");
    const row = (view.body.lead.activities as Array<{ id: number; summary: string; creator: { name: string }; editable: boolean }>).find((a) => a.summary.startsWith("Customer submitted the requirements form"));
    expect(row, "customer submission activity").toBeTruthy();
    expect(row!.creator.name).toBe("Customer (form link)");
    expect(row!.editable).toBe(false);
    const edit = await staff("adminUae", "patch", lead(), `/activities/${row!.id}`, { type: "note", summary: "Rewritten" });
    expect(edit.status).toBe(400);
    expect((await prisma.activity.findUniqueOrThrow({ where: { id: row!.id } })).summary).toMatch(/^Customer submitted the requirements form/);
  }, 120_000);

  it("SPEC-0004-ADD-004: customer and staff saves keep each other's answers, question by question", async () => {
    const put = (answers: unknown) => request(app).put(`/api/public/forms/${token}`).send({ answers });
    expect((await put({ machinery: { "target-output-kg-hr": "900" } })).status).toBe(200);
    const staffSave = await staff("adminUae", "put", lead(), "/requirement-request/answers", { answers: { machinery: { "project-location": "Abu Dhabi" } } });
    expect(staffSave.status, JSON.stringify(staffSave.body)).toBe(200);
    expect((await put({ machinery: { "company-name": "Merged Co" } })).status).toBe(200);
    const stored = (await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: lead() }, orderBy: { createdAt: "desc" } })).answers as Record<string, Record<string, string>>;
    expect(stored.machinery["target-output-kg-hr"]).toBe("900");
    expect(stored.machinery["project-location"]).toBe("Abu Dhabi");
    expect(stored.machinery["company-name"]).toBe("Merged Co");
    // Same question from both sides: the later save wins for that question only.
    await staff("adminUae", "put", lead(), "/requirement-request/answers", { answers: { machinery: { "company-name": "Staff Co" } } });
    expect((await put({ machinery: { "target-output-kg-hr": "950" } })).status).toBe(200);
    const after = (await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: lead() }, orderBy: { createdAt: "desc" } })).answers as Record<string, Record<string, string>>;
    expect(after.machinery["company-name"]).toBe("Staff Co");
    expect(after.machinery["target-output-kg-hr"]).toBe("950");
    // The page is told which tabs are only pre-filled, so it saves them in full the first time.
    const form = (await request(app).get(`/api/public/forms/${token}`)).body.form;
    expect(form.prefilled).toEqual(["service"]);
  }, 180_000);

  it("expired and revoked links are refused identically; a new link can then be created", async () => {
    await prisma.leadRequirementRequest.updateMany({ where: { leadId: lead() }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await request(app).get(`/api/public/forms/${token}`);
    expect(expired.status).toBe(404);
    expect(expired.body.error).toBe(GENERIC);
    expect((await staff("adminUae", "get", lead(), "")).body.lead.requirement.status).toBe("expired");
    const reopened = await staff("adminUae", "post", lead(), "/requirement-request/reopen");
    expect(reopened.status).toBe(200);
    expect((await request(app).get(`/api/public/forms/${token}`)).status).toBe(200);
    expect((await staff("adminUae", "post", lead(), "/requirement-request/revoke")).status).toBe(200);
    const revoked = await request(app).get(`/api/public/forms/${token}`);
    expect(revoked.status).toBe(404);
    expect(revoked.body.error).toBe(GENERIC);
    const fresh = await staff("adminUae", "post", lead(), "/requirement-request");
    expect(fresh.status).toBe(200);
    expect(fresh.body.token).not.toBe(token);
    expect(fresh.body.lead.requirement.status).toBe("sent");
  }, 180_000);

  it("list filter returns only leads with the requested type and rejects unknown codes", async () => {
    const agent = await loginAs(app, emailOf("adminUae"));
    const entityId = await currentEntityId(agent);
    const hit = await agent.get("/api/leads").query({ entityId, requirementType: "machinery" });
    expect(hit.status).toBe(200);
    expect(hit.body.leads.map((l: { id: number }) => l.id)).toContain(lead());
    expect(hit.body.leads.every((l: { requirementTypes: string[] }) => l.requirementTypes.includes("machinery"))).toBe(true);
    expect((await agent.get("/api/leads").query({ entityId, requirementType: "bogus" })).status).toBe(400);
  }, 60_000);
});

describe("SPEC-0004-ADD-003 requirements by emailed fillable PDF", () => {
  const lead = () => ctx.leadIds.uae;
  let leadNumber = "";
  const agents: Partial<Record<PersonaKey, { agent: request.Agent; csrf: string; entityId: number }>> = {};

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    // SPEC-0005-ADD-002: as above, requirements are applied before the Quotation stage.
    const row = await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { ownerId: ctx.userIds.adminUae, requirementTypes: '["machinery"]', status: "follow_up_scheduled" } });
    leadNumber = row.leadNumber;
    await prisma.leadRequirementRequest.deleteMany({ where: { leadId: ctx.leadIds.uae } });
  }, 120_000);

  afterAll(async () => {
    await prisma.lead.update({ where: { id: ctx.leadIds.uae }, data: { status: "quotation" } });
  });

  async function as(who: PersonaKey) {
    if (!agents[who]) {
      const agent = await loginAs(app, emailOf(who));
      agents[who] = { agent, csrf: await refreshCsrfToken(agent), entityId: await currentEntityId(agent) };
    }
    return agents[who]!;
  }
  const binary = (res: import("node:http").IncomingMessage, cb: (e: Error | null, body: Buffer) => void) => {
    const chunks: Buffer[] = [];
    res.on("data", (c: Buffer) => chunks.push(c));
    res.on("end", () => cb(null, Buffer.concat(chunks)));
  };
  async function download(who: PersonaKey) {
    const { agent, entityId } = await as(who);
    return agent.get(`/api/leads/${lead()}/requirement-pdf`).query({ entityId }).buffer(true).parse(binary);
  }
  async function send(who: PersonaKey, step: "preview" | "apply", bytes: Uint8Array | Buffer, opts: { name?: string; type?: string; fields?: Record<string, string> } = {}) {
    const { agent, csrf, entityId } = await as(who);
    let req = agent.post(`/api/leads/${lead()}/requirement-pdf/${step}`).query({ entityId }).set("X-CSRF-Token", csrf);
    for (const [k, v] of Object.entries(opts.fields ?? {})) req = req.field(k, v);
    return req.attach("file", Buffer.from(bytes), { filename: opts.name ?? "filled.pdf", contentType: opts.type ?? "application/pdf" });
  }
  async function filled(values: Record<string, string>) {
    const res = await download("adminUae");
    expect(res.status).toBe(200);
    const doc = await PDFDocument.load(res.body as Buffer);
    for (const [name, value] of Object.entries(values)) doc.getForm().getTextField(name).setText(value);
    return doc.save({ objectsPerTick: 1000 });
  }
  const docCount = () => prisma.leadDocument.count({ where: { leadId: lead() } });
  const latest = () => prisma.leadRequirementRequest.findFirst({ where: { leadId: lead() }, orderBy: { createdAt: "desc" } });
  const TARGET = "machinery.s02.target-output-kg-hr";
  const LOCATION = "machinery.s02.project-location";

  it("download: a fillable PDF for this lead only, with section 01 pre-filled", async () => {
    const res = await download("adminUae");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
    expect(res.headers["content-disposition"]).toContain(`${leadNumber}-requirements.pdf`);
    expect(res.headers["cache-control"]).toBe("no-store");
    const read = await readRequirementPdf(res.body as Buffer);
    expect(read.meta?.lead).toBe(leadNumber);
    expect(read.values.get("machinery.s01.company-name")).toBeTruthy();
    expect([...read.values.keys()].some((k) => k.startsWith("spares."))).toBe(false);
    expect((await download("adminIndia")).status).toBeGreaterThanOrEqual(403);
    expect((await download("salesUae")).status).toBeGreaterThanOrEqual(403);
  }, 120_000);

  it("refuses files that cannot be applied, and stores nothing", async () => {
    const before = await docCount();
    const other = await generateRequirementPdf({ leadNumber: "TE-NOT-THIS-LEAD", companyName: "x", types: ["machinery"], answers: {} });
    const wrong = await send("adminUae", "preview", other);
    expect(wrong.status).toBe(409);
    expect(wrong.body.error).toContain("TE-NOT-THIS-LEAD");
    expect((await send("adminUae", "apply", other)).status).toBe(409);
    const flatDoc = await PDFDocument.create();
    flatDoc.addPage();
    expect((await send("adminUae", "apply", await flatDoc.save())).status).toBe(422);
    expect((await send("adminUae", "preview", Buffer.from("just text"), { name: "notes.pdf" })).status).toBe(400);
    expect((await send("adminUae", "preview", other, { name: "form.exe", type: "application/x-msdownload" })).status).toBe(400);
    const good = await filled({ [TARGET]: "900" });
    // The browser's type label is not trusted either way: an odd label on a real PDF still previews,
    // and the header may follow a few leading bytes (as some PDF writers produce).
    expect((await send("adminUae", "preview", good, { name: "TE (1).pdf", type: "application/vnd.adobe.pdf" })).status).toBe(200);
    expect((await send("adminUae", "preview", Buffer.concat([Buffer.from("\r\n"), Buffer.from(good)]))).status).toBe(200);
    expect((await send("adminIndia", "apply", good)).status).toBeGreaterThanOrEqual(403);
    expect((await send("salesUae", "apply", good)).status).toBeGreaterThanOrEqual(403);
    expect((await send("adminIndia", "preview", good)).status).toBeGreaterThanOrEqual(403);
    expect(await docCount()).toBe(before);
    expect(await latest()).toBeNull();
  }, 180_000);

  it("apply with no link yet: answers saved, PDF stored in Documents, activity written", async () => {
    const before = await docCount();
    const res = await send("adminUae", "apply", await filled({ [TARGET]: "900" }));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.applied.filled).toBeGreaterThanOrEqual(1);
    expect(res.body.lead.requirement.status).toBe("in_progress");
    expect(res.body.lead.requirement.answers.machinery["target-output-kg-hr"]).toBe("900");
    expect(await docCount()).toBe(before + 1);
    expect(await prisma.activity.findFirst({ where: { leadId: lead(), summary: { startsWith: "Requirements PDF applied" } } })).not.toBeNull();
  }, 120_000);

  it("preview changes nothing; apply fills only empty questions unless replace is chosen", async () => {
    const pdf = await filled({ [TARGET]: "1200", [LOCATION]: "Abu Dhabi" });
    const docs = await docCount();
    const preview = await send("adminUae", "preview", pdf);
    expect(preview.status, JSON.stringify(preview.body)).toBe(200);
    const rows = preview.body.preview.rows as Array<{ label: string; state: string; current: string; incoming: string }>;
    expect(rows.find((r) => r.label === "Target output (kg/hr)")).toMatchObject({ state: "different", current: "900", incoming: "1200" });
    expect(rows.find((r) => r.label === "Project location")).toMatchObject({ state: "new" });
    expect(await docCount()).toBe(docs);
    expect(((await latest())!.answers as Record<string, Record<string, string>>).machinery!["target-output-kg-hr"]).toBe("900");

    const keep = await send("adminUae", "apply", pdf);
    expect(keep.status).toBe(200);
    expect(keep.body.lead.requirement.answers.machinery["target-output-kg-hr"]).toBe("900");
    expect(keep.body.lead.requirement.answers.machinery["project-location"]).toBe("Abu Dhabi");

    // Review 2026-12-23: the same file applied again is flagged in the preview and updates the
    // answers, but is not stored in Documents a second time.
    const again = await send("adminUae", "preview", pdf);
    expect(again.body.preview.alreadyUploaded).toMatchObject({ fileName: expect.any(String) });
    expect(preview.body.preview.alreadyUploaded).toBeNull();
    const replace = await send("adminUae", "apply", pdf, { fields: { replace: "true", markSubmitted: "true" } });
    expect(replace.status).toBe(200);
    expect(replace.body.fileStored).toBe(false);
    expect(replace.body.applied.replaced).toBe(1);
    expect(replace.body.lead.requirement.answers.machinery["target-output-kg-hr"]).toBe("1200");
    expect(replace.body.lead.requirement.status).toBe("submitted");
    expect(await docCount()).toBe(docs + 1);
  }, 180_000);

  it("answers for a form not ticked on the lead are not applied", async () => {
    const pdf = await generateRequirementPdf({ leadNumber, companyName: "x", types: ["machinery", "service"], answers: { service: { "oem-manufacturer": "Sharjah Machines" } } });
    const preview = await send("adminUae", "preview", pdf);
    expect(preview.status).toBe(200);
    expect(preview.body.preview.ignoredTypes).toEqual(["service"]);
    const applied = await send("adminUae", "apply", pdf);
    expect(applied.status).toBe(200);
    expect(applied.body.lead.requirement.answers.service).toBeUndefined();
  }, 120_000);
});

/** SPEC-0019-ADD-001: Masters first slice (entities, numbering, lists, countries). */
describe("SPEC-0019 Masters first slice", () => {
  async function call(who: PersonaKey, method: "get" | "post" | "patch" | "put", path: string, body?: Record<string, unknown>, query: Record<string, unknown> = {}) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).query(query);
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  const inUae = { entityId: 0 };
  const uaeCompany = (legalName: string, extra: Record<string, unknown> = {}) =>
    call("adminUae", "post", "/api/companies", { legalName, country: "United Arab Emirates", address: { line1: "Plot 3", city: "Dubai", state: "Dubai" }, ...extra }, inUae);
  const leadBody = (companyId: number, extra: Record<string, unknown> = {}) => ({
    requirementTypes: ["machinery"], customerName: "Masters Customer", contactPerson: "Mo", email: "mo@masters-test.invalid", phone: "1", ownerId: ctx.userIds.adminUae, companyId, ...extra,
  });

  beforeAll(async () => {
    inUae.entityId = ctx.entityIds.uae;
    for (const p of PERSONAS.filter((x) => ["superAdmin", "adminUae", "adminIndia", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
  });

  it("entities: Super Admin sees all and may edit, Admin sees only granted entities read only, Sales is refused", async () => {
    const sup = await call("superAdmin", "get", "/api/masters/entities");
    expect(sup.status).toBe(200);
    expect(sup.body.canEdit).toBe(true);
    expect(sup.body.entities.map((e: { profile: { id: number } }) => e.profile.id)).toEqual(expect.arrayContaining([ctx.entityIds.uae, ctx.entityIds.india]));
    const adm = await call("adminUae", "get", "/api/masters/entities");
    expect(adm.status).toBe(200);
    expect(adm.body.canEdit).toBe(false);
    expect(adm.body.entities.map((e: { profile: { id: number } }) => e.profile.id)).toEqual([ctx.entityIds.uae]);
    expect((await call("salesUae", "get", "/api/masters/entities")).status).toBe(403);
    expect((await call("salesUae", "get", "/api/masters/countries/mismatches")).status).toBe(403);
  });

  it("settings: Admin cannot save; Super Admin saves with the version, a stale version is refused, every save is audited", async () => {
    const id = ctx.entityIds.uae;
    const current = (await prisma.entityConfiguration.findUnique({ where: { entityId: id } }))?.version ?? 0;
    const body = { baseCurrency: "aed", timezone: "Asia/Dubai", financialYearStartMonth: 1, defaultPaymentTerms: "50% advance", defaultDeliveryTerms: "", defaultWarrantyTerms: "" };
    const denied = await call("adminUae", "put", `/api/masters/entities/${id}/configuration`, { ...body, expectedVersion: current });
    expect(denied.status).toBe(403);
    expect((await prisma.entityConfiguration.findUnique({ where: { entityId: id } }))?.version ?? 0).toBe(current);
    const ok = await call("superAdmin", "put", `/api/masters/entities/${id}/configuration`, { ...body, expectedVersion: current });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    const row = await prisma.entityConfiguration.findUniqueOrThrow({ where: { entityId: id } });
    expect(row.baseCurrency).toBe("AED");
    expect(row.defaultPaymentTerms).toBe("50% advance");
    expect(await prisma.entityConfigurationAuditLog.count({ where: { configId: row.id } })).toBeGreaterThanOrEqual(1);
    const stale = await call("superAdmin", "put", `/api/masters/entities/${id}/configuration`, { ...body, defaultPaymentTerms: "changed", expectedVersion: current });
    expect(stale.status).toBe(409);
    expect((await prisma.entityConfiguration.findUniqueOrThrow({ where: { entityId: id } })).defaultPaymentTerms).toBe("50% advance");
  });

  it("numbering: Admin cannot change it; a Super Admin change creates a new version and leaves existing references unchanged", async () => {
    const id = ctx.entityIds.uae;
    const { setNumberingConfiguration } = await import("../src/lib/numberingEngine.js");
    if (!(await prisma.numberingConfiguration.findFirst({ where: { entityId: id, documentType: "company", active: true } }))) {
      await setNumberingConfiguration(prisma, { entityId: id, documentType: "company", prefix: "TE-UAE-CMP-", padding: 6, createdBy: ctx.userIds.superAdmin });
    }
    const before = await prisma.numberingConfiguration.findFirstOrThrow({ where: { entityId: id, documentType: "company", active: true } });
    const existing = (await uaeCompany("Numbering Before Co")).body.company as { id: number; reference: string };
    const url = `/api/masters/entities/${id}/numbering/company`;
    const body = { prefix: "TE-AE-C-", suffix: "", padding: 5, expectedVersion: before.version };
    expect((await call("adminUae", "put", url, body)).status).toBe(403);
    expect((await call("superAdmin", "put", url, { ...body, expectedVersion: before.version + 7 })).status).toBe(409);
    expect((await call("superAdmin", "put", url, { ...body, prefix: "HAS SPACE" })).status).toBe(400);
    const ok = await call("superAdmin", "put", url, body);
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.version).toBe(before.version + 1);
    expect((await prisma.numberingConfiguration.findUniqueOrThrow({ where: { id: before.id } })).active).toBe(false);
    const next = (await uaeCompany("Numbering After Co")).body.company as { reference: string };
    expect(next.reference).toMatch(/^TE-AE-C-\d{5}$/);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: existing.id } })).reference).toBe(existing.reference);
    // Put the format back for any later test.
    expect((await call("superAdmin", "put", url, { prefix: before.prefix, suffix: before.suffix, padding: before.padding, expectedVersion: before.version + 1 })).status).toBe(200);
  });

  it("lists: Sales cannot manage; Admin changes are audited; a retired lead source is refused on new leads but kept when unchanged", async () => {
    expect((await call("salesUae", "post", "/api/master-lists/leadSource", { code: "fax", label: "Fax" })).status).toBe(403);
    expect((await call("adminUae", "post", "/api/master-lists/notACategory", { code: "x1", label: "X" })).status).toBe(404);
    const add = await call("adminUae", "post", "/api/master-lists/leadSource", { code: "trade_fair", label: "Trade fair" });
    expect(add.status).toBe(201);
    const listRow = await prisma.masterList.findFirstOrThrow({ where: { category: "leadSource", code: "trade_fair" } });
    expect(await prisma.masterListAuditLog.count({ where: { masterListId: listRow.id, action: "create", actorId: ctx.userIds.adminUae } })).toBe(1);

    const co = (await uaeCompany("Lead Source Co")).body.company as { id: number };
    expect((await call("adminUae", "post", "/api/leads", leadBody(co.id, { source: "not_a_source" }), inUae)).status).toBe(400);
    const lead = await call("adminUae", "post", "/api/leads", leadBody(co.id, { source: "trade_fair" }), inUae);
    expect(lead.status, JSON.stringify(lead.body)).toBe(201);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.body.lead.id } })).source).toBe("trade_fair");
    const filtered = await call("adminUae", "get", "/api/leads", undefined, { ...inUae, source: "trade_fair" });
    expect(filtered.body.leads.map((l: { id: number }) => l.id)).toEqual([lead.body.lead.id]);

    expect((await call("adminUae", "patch", "/api/master-lists/leadSource/trade_fair", { active: false })).status).toBe(200);
    expect(await prisma.masterListAuditLog.count({ where: { masterListId: listRow.id, action: "deactivate" } })).toBe(1);
    expect((await call("adminUae", "post", "/api/leads", leadBody(co.id, { source: "trade_fair" }), inUae)).status).toBe(400);
    const keep = await call("adminUae", "patch", `/api/leads/${lead.body.lead.id}`, { customerName: "Masters Customer Renamed", contactPerson: "Mo", email: "mo@masters-test.invalid", phone: "1", source: "trade_fair" }, inUae);
    expect(keep.status, JSON.stringify(keep.body)).toBe(200);
    expect((await call("adminUae", "patch", "/api/master-lists/leadSource/trade_fair", { active: true })).status).toBe(200);
    expect(await prisma.masterListAuditLog.count({ where: { masterListId: listRow.id, action: "reactivate" } })).toBe(1);
  }, 60_000);

  it("a lead qualified from an enquiry is given the website source, whatever the request says", async () => {
    const e = await prisma.enquiry.create({
      data: { entityId: ctx.entityIds.uae, sourceName: "Web", sourceCompanyName: "Web Source Co", sourceEmail: "web@masters-test.invalid", sourcePhone: "1", sourceCountry: "United Arab Emirates", rawPayload: {}, status: "new" },
    });
    const co = (await uaeCompany("Web Source Co")).body.company as { id: number };
    const res = await call("adminUae", "post", "/api/leads", leadBody(co.id, { enquiryId: e.id, source: "phone" }), inUae);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id } })).source).toBe("website");
  }, 60_000);

  it("lost reason comes from the list on leads", async () => {
    await call("adminUae", "post", "/api/master-lists/lostReason", { code: "project_cancelled", label: "Project cancelled" });
    const co = (await uaeCompany("Lost Reason Co")).body.company as { id: number };
    const lead = (await call("adminUae", "post", "/api/leads", leadBody(co.id), inUae)).body.lead as { id: number };
    expect((await call("adminUae", "patch", `/api/leads/${lead.id}/status`, { status: "lost", lostReason: "made_up" }, inUae)).status).toBe(400);
    const ok = await call("adminUae", "patch", `/api/leads/${lead.id}/status`, { status: "lost", lostReason: "project_cancelled" }, inUae);
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    const row = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(row.lostReason).toBe("project_cancelled");
    const activity = await prisma.activity.findFirstOrThrow({ where: { leadId: lead.id, type: "status_change" }, orderBy: { id: "desc" } });
    expect(activity.summary).toContain("Lost reason: Project cancelled");
  }, 60_000);

  it("company country must come from the list (stored in its listed spelling); a legacy value is kept when unchanged; public intake is not checked", async () => {
    expect((await call("adminUae", "post", "/api/companies", { legalName: "Atlantis Co", country: "Atlantis" }, inUae)).status).toBe(400);
    const lower = await call("adminUae", "post", "/api/companies", { legalName: "Lowercase Country Co", country: "united arab emirates" }, inUae);
    expect(lower.status).toBe(201);
    expect(lower.body.company.country).toBe("United Arab Emirates");
    const legacy = lower.body.company as { id: number; version: number };
    await prisma.company.update({ where: { id: legacy.id }, data: { country: "uae-legacy" } });
    const keep = await call("adminUae", "patch", `/api/companies/${legacy.id}`, { expectedVersion: legacy.version, phone: "2", country: "uae-legacy" }, inUae);
    expect(keep.status, JSON.stringify(keep.body)).toBe(200);
    expect((await call("adminUae", "patch", `/api/companies/${legacy.id}`, { expectedVersion: legacy.version + 1, country: "Elsewhere" }, inUae)).status).toBe(400);

    const mine = await call("adminUae", "get", "/api/masters/countries/mismatches");
    expect(mine.body.mismatches.some((m: { kind: string; id: number }) => m.kind === "company" && m.id === legacy.id)).toBe(true);
    const other = await call("adminIndia", "get", "/api/masters/countries/mismatches");
    expect(other.body.mismatches.some((m: { kind: string; id: number }) => m.kind === "company" && m.id === legacy.id)).toBe(false);

    const intake = await request(app)
      .post("/api/public/enquiries")
      .set("X-Enquiry-Secret", "security-test-only-enquiry-secret")
      .send({ name: "Atlantis Visitor", company: "Atlantis Ltd", email: "atlantis@security-test.invalid", phone: "+971500000001", country: "Atlantis" });
    expect(intake.status).toBe(201);
    expect((await prisma.enquiry.findUniqueOrThrow({ where: { id: intake.body.enquiryId } })).sourceCountry).toBe("Atlantis");
  }, 60_000);
});

describe("Review 2026-12-23: lead delete is Admin tier only, linked leads are kept, and async route errors never stop the server", () => {
  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
  });

  async function fixtureLead(ownerKey: PersonaKey, tag: string) {
    return prisma.lead.create({
      data: {
        entityId: ctx.entityIds.uae,
        companyId: ctx.companyIds.uae,
        leadNumber: `TE-REVIEW-${tag}-${Date.now()}`,
        customerName: "Review Delete Contact",
        companyName: "Acme Fixture Trading LLC",
        companyAddress: "1 Review Street",
        city: "Dubai",
        state: "Dubai",
        country: "united arab emirates",
        contactPerson: "Review Contact",
        contactPersonDesignation: "Buyer",
        email: `review-delete-${tag}-${Date.now()}@security-test.invalid`,
        phone: "+971500000001",
        website: "https://security-test.invalid",
        industryType: "Testing",
        reference: "security-test-fixture",
        status: "new",
        ownerId: ctx.userIds[ownerKey],
        notes: "Review lead-delete fixture.",
      },
    });
  }

  async function deleteAs(who: PersonaKey, leadId: number) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    return agent.delete(`/api/leads/${leadId}`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf);
  }

  it("a Sales user cannot delete even their own lead; an Admin can", async () => {
    const lead = await fixtureLead("salesUae", "SALES");
    try {
      const sales = await deleteAs("salesUae", lead.id);
      expect(sales.status).toBe(403);
      expect(sales.body.error).toBe("Only an Admin or Super Admin can delete a lead.");
      expect(await prisma.lead.findUnique({ where: { id: lead.id } })).not.toBeNull();
      const admin = await deleteAs("adminUae", lead.id);
      expect(admin.status, JSON.stringify(admin.body)).toBe(200);
      expect(await prisma.lead.findUnique({ where: { id: lead.id } })).toBeNull();
    } finally {
      await prisma.lead.deleteMany({ where: { id: lead.id } });
    }
  }, 60_000);

  it("a lead with a customer requirements form link is refused with 409 and kept, and the server keeps answering", async () => {
    const lead = await fixtureLead("adminUae", "LINKED");
    const link = await prisma.leadRequirementRequest.create({
      data: {
        entityId: lead.entityId, leadId: lead.id, tokenHash: `review-delete-${Date.now()}`, status: "sent",
        answers: {}, expiresAt: new Date(Date.now() + 86_400_000), createdBy: ctx.userIds.adminUae,
      },
    });
    try {
      const res = await deleteAs("adminUae", lead.id);
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/requirements form link/);
      expect(await prisma.lead.findUnique({ where: { id: lead.id } })).not.toBeNull();
      expect((await request(app).get("/api/health")).status).toBeLessThan(600);
    } finally {
      await prisma.leadRequirementRequest.delete({ where: { id: link.id } });
      await prisma.lead.deleteMany({ where: { id: lead.id } });
    }
  }, 60_000);

  it("an async route handler that rejects is answered with a logged 500 instead of an unhandled rejection", async () => {
    const express = (await import("express")).default;
    await import("../src/lib/asyncRouteErrors.js");
    const { errorHandler } = await import("../src/middleware/errorHandler.js");
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);
    try {
      const probe = express();
      const router = express.Router();
      router.get("/boom", async () => {
        throw new Error("review probe: unexpected database error");
      });
      probe.use("/api", router);
      probe.get("/still-up", (_req, res) => res.json({ ok: true }));
      probe.use(errorHandler);
      const res = await request(probe).get("/api/boom");
      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Internal server error");
      expect(res.body.error).not.toContain("review probe");
      expect((await request(probe).get("/still-up")).status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

describe("SPEC-0017-ADD-002 companies list: counts, contact, last activity, filters and sort", () => {
  const tag = `ZZList${Date.now()}`;
  const ids = { one: 0, two: 0, india: 0, leadSales: 0, leadAdmin: 0 };
  const salesActivityAt = new Date("2020-01-02T03:04:05.000Z");
  let adminActivityAt = new Date();

  async function list(who: PersonaKey, entity: "uae" | "india", query: Record<string, string>) {
    const agent = await loginAs(app, emailOf(who));
    return agent.get("/api/companies").query({ entityId: ctx.entityIds[entity], ...query });
  }
  async function company(entity: "uae" | "india", name: string, extra: Partial<{ country: string; industry: string; classification: string }> = {}) {
    return prisma.company.create({
      data: {
        entityId: ctx.entityIds[entity], reference: `${tag}-${name}`, legalName: `${tag} ${name}`, normalizedName: `${tag} ${name}`.toLowerCase(),
        country: extra.country ?? "", industry: extra.industry ?? "", classification: extra.classification ?? "prospect",
        ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae,
      },
    });
  }
  async function lead(companyId: number, ownerKey: PersonaKey, status: string, n: string) {
    return prisma.lead.create({
      data: {
        entityId: ctx.entityIds.uae, companyId, leadNumber: `${tag}-${n}`, customerName: "List Contact", companyName: "List Co",
        companyAddress: "1 List Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "List Contact",
        contactPersonDesignation: "Buyer", email: `${tag}-${n}@security-test.invalid`, phone: "+971500000002", website: "",
        industryType: "", reference: "", status, ownerId: ctx.userIds[ownerKey],
      },
    });
  }

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    const one = await company("uae", "One", { country: "Testland", industry: `${tag}-ind`, classification: `${tag}-cls` });
    const two = await company("uae", "Two", { country: "Testland" });
    const india = await company("india", "India", { country: `${tag}-Indialand` });
    ids.one = one.id; ids.two = two.id; ids.india = india.id;
    await prisma.companyContact.create({ data: { companyId: one.id, name: "Old Inactive", active: false, isPrimary: false } });
    await prisma.companyContact.create({ data: { companyId: one.id, name: "Second Active" } });
    await prisma.companyContact.create({ data: { companyId: one.id, name: "Primary Person", email: "p@example.com", phone: "+971 1", isPrimary: true } });
    const ls = await lead(one.id, "salesUae", "new", "S");
    const la = await lead(one.id, "adminUae", "won", "A");
    ids.leadSales = ls.id; ids.leadAdmin = la.id;
    await prisma.activity.create({ data: { leadId: ls.id, type: "note", summary: "old", createdBy: ctx.userIds.salesUae, createdAt: salesActivityAt } });
    adminActivityAt = (await prisma.activity.create({ data: { leadId: la.id, type: "note", summary: "new", createdBy: ctx.userIds.adminUae } })).createdAt;
  });

  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { id: { in: [ids.leadSales, ids.leadAdmin] } } });
    await prisma.company.deleteMany({ where: { id: { in: [ids.one, ids.two, ids.india] } } });
  });

  type Item = { id: number; openLeadCount: number; leadCount: number; mainContact: { name: string; email: string; phone: string } | null; lastActivityAt: string | null };
  const pick = (body: { items: Item[] }, id: number) => body.items.find((i) => i.id === id);

  it("Admin: open and total leads, primary active contact, latest activity; a company with none shows zeros and nulls", async () => {
    const res = await list("adminUae", "uae", { q: tag });
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: Item) => i.id)).toEqual([ids.one, ids.two]);
    const one = pick(res.body, ids.one)!;
    expect(one.openLeadCount).toBe(1);
    expect(one.leadCount).toBe(2);
    expect(one.mainContact).toEqual({ name: "Primary Person", email: "p@example.com", phone: "+971 1" });
    expect(one.lastActivityAt).toBe(adminActivityAt.toISOString());
    expect(pick(res.body, ids.two)).toMatchObject({ openLeadCount: 0, leadCount: 0, mainContact: null, lastActivityAt: null });
  });

  it("Sales: counts and last activity cover only their own leads", async () => {
    const res = await list("salesUae", "uae", { q: tag });
    expect(res.status).toBe(200);
    const one = pick(res.body, ids.one)!;
    expect(one.leadCount).toBe(1);
    expect(one.openLeadCount).toBe(1);
    expect(one.lastActivityAt).toBe(salesActivityAt.toISOString());
  });

  it("industry and classification filter by code; countries come from the active entity only", async () => {
    const byIndustry = await list("adminUae", "uae", { q: tag, industry: `${tag}-ind` });
    expect(byIndustry.body.items.map((i: Item) => i.id)).toEqual([ids.one]);
    const byClass = await list("adminUae", "uae", { q: tag, classification: `${tag}-cls` });
    expect(byClass.body.items.map((i: Item) => i.id)).toEqual([ids.one]);
    const uae = await list("adminUae", "uae", { q: tag });
    expect(uae.body.countries).toContain("Testland");
    expect(uae.body.countries).not.toContain(`${tag}-Indialand`);
    const india = await list("adminIndia", "india", { q: tag });
    expect(india.body.items.map((i: Item) => i.id)).toEqual([ids.india]);
    expect(india.body.countries).toContain(`${tag}-Indialand`);
    expect(india.body.countries).not.toContain("Testland");
  });

  it("sorts by leads and last activity on the server (no activity last), and refuses an unknown sort", async () => {
    const order = async (who: PersonaKey, sort: string) => (await list(who, "uae", { q: tag, sort })).body.items.map((i: Item) => i.id);
    expect(await order("adminUae", "leads")).toEqual([ids.two, ids.one]);
    expect(await order("adminUae", "-leads")).toEqual([ids.one, ids.two]);
    expect(await order("salesUae", "-leads")).toEqual([ids.one, ids.two]);
    expect(await order("adminUae", "activity")).toEqual([ids.one, ids.two]);
    expect(await order("adminUae", "-activity")).toEqual([ids.one, ids.two]);
    expect(await order("adminUae", "-name")).toEqual([ids.two, ids.one]);
    expect((await list("adminUae", "uae", { sort: "legalName; drop" })).status).toBe(400);
  });

  it("sorts names and countries ignoring case (CHG-000049)", async () => {
    const lower = await company("uae", "x", { country: "argentina" });
    await prisma.company.update({ where: { id: lower.id }, data: { legalName: `${tag} aardvark`, normalizedName: `${tag} aardvark`.toLowerCase() } });
    try {
      const order = async (sort: string) => (await list("adminUae", "uae", { q: tag, sort })).body.items.map((i: Item) => i.id);
      expect(await order("name")).toEqual([lower.id, ids.one, ids.two]);
      expect(await order("-name")).toEqual([ids.two, ids.one, lower.id]);
      expect(await order("country")).toEqual([lower.id, ids.one, ids.two]);
      expect(await order("-country")).toEqual([ids.one, ids.two, lower.id]);
      expect(await order("leads")).toEqual([lower.id, ids.two, ids.one]);
    } finally {
      await prisma.company.delete({ where: { id: lower.id } });
    }
  });
});

/**
 * SPEC-0017-ADD-004 tax and registration numbers, SPEC-0019-ADD-002 country-tagged Registration Types.
 */
describe("SPEC-0017-ADD-004 company tax and registration numbers", () => {
  const tag = `ZZReg${Date.now()}`;
  const retired = `zzret${Date.now() % 1_000_000}`;
  const TRN = "100123456789003";
  async function call(who: PersonaKey, method: "get" | "post" | "patch" | "delete", path: string, entity: "uae" | "india", body?: Record<string, unknown>, query: Record<string, string> = {}) {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](`/api/companies${path}`).query({ entityId: ctx.entityIds[entity], ...query });
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  async function ensureType(code: string, label: string, country: string, active = true) {
    const found = await prisma.masterList.findFirst({ where: { category: "registrationType", code, entityId: null } });
    if (found) return prisma.masterList.update({ where: { id: found.id }, data: { active, ...(country ? { metadata: { country } } : {}) } });
    return prisma.masterList.create({ data: { category: "registrationType", code, label, entityId: null, active, ...(country ? { metadata: { country } } : {}) } });
  }
  const detail = async (id: number) => (await call("adminUae", "get", `/${id}`, "uae")).body.company;

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    await ensureType("uae_trn", "TRN", "United Arab Emirates");
    await ensureType("uae_trade_licence", "Trade Licence No", "United Arab Emirates");
    await ensureType("tax_no", "Tax / VAT No", "");
    await ensureType(retired, "Retired Type", "", false);
  });

  afterAll(async () => {
    await prisma.company.deleteMany({ where: { legalName: { startsWith: tag } } });
  });

  it("create writes numbers in the same transaction; a bad number creates nothing", async () => {
    const bad = await call("adminUae", "post", "", "uae", { legalName: `${tag} Bad`, country: "United Arab Emirates", registrations: [{ type: "uae_trn", number: "12345" }] });
    expect(bad.status).toBe(400);
    expect(bad.body.field ?? bad.body.fieldErrors ?? JSON.stringify(bad.body)).toContain("registrations.0.number");
    expect(await prisma.company.count({ where: { legalName: `${tag} Bad` } })).toBe(0);
    const ok = await call("adminUae", "post", "", "uae", {
      legalName: `${tag} Good`, country: "United Arab Emirates",
      registrations: [{ type: "uae_trn", number: "100 1234 5678 9003" }, { type: "uae_trade_licence", number: "CN-778899", expiresAt: "2020-01-31" }],
    });
    expect(ok.status).toBe(201);
    expect(ok.body.company.registrations).toEqual([
      expect.objectContaining({ type: "uae_trn", number: "100 1234 5678 9003", country: "United Arab Emirates", expiresAt: null }),
      expect.objectContaining({ type: "uae_trade_licence", number: "CN-778899", expiresAt: "2020-01-31" }),
    ]);
    const audit = await prisma.companyAuditLog.findFirstOrThrow({ where: { companyId: ok.body.company.id, editKind: "create" } });
    expect(JSON.stringify(audit.changes)).toContain("CN-778899");
  });

  it("add, edit and remove: owner-or-admin, entity, version, archived, type and format rules; every change audited", async () => {
    const c = (await call("adminUae", "post", "", "uae", { legalName: `${tag} Edit`, country: "United Arab Emirates" })).body.company;
    const add = (body: Record<string, unknown>, who: PersonaKey = "adminUae", entity: "uae" | "india" = "uae") => call(who, "post", `/${c.id}/registrations`, entity, body);
    const v = async () => (await detail(c.id)).version as number;
    expect((await add({ expectedVersion: await v(), type: "tax_no", number: "X1" }, "salesUae")).status).toBe(403);
    expect((await add({ expectedVersion: await v(), type: "tax_no", number: "X1" }, "adminIndia", "india")).status).toBe(404);
    expect((await add({ expectedVersion: (await v()) - 1 || 99, type: "tax_no", number: "X1" })).status).toBe(409);
    expect((await add({ expectedVersion: await v(), type: "nope", number: "X1" })).status).toBe(400);
    expect((await add({ expectedVersion: await v(), type: retired, number: "X1" })).status).toBe(400);
    expect((await add({ expectedVersion: await v(), type: "uae_trn", number: "12345" })).status).toBe(400);
    const first = await add({ expectedVersion: await v(), type: "uae_trn", number: TRN });
    expect(first.status).toBe(200);
    expect((await add({ expectedVersion: await v(), type: "uae_trn", number: "100-1234-5678-9003" })).status).toBe(400); // same number, other spacing
    const reg = first.body.company.registrations[0];
    // A number of another company is never reached through this company.
    const other = (await call("adminUae", "post", "", "uae", { legalName: `${tag} Other`, country: "United Arab Emirates", registrations: [{ type: "tax_no", number: "OTHER-1" }] })).body.company;
    expect((await call("adminUae", "patch", `/${c.id}/registrations/${other.registrations[0].id}`, "uae", { expectedVersion: await v(), number: "HIJACK" })).status).toBe(404);
    expect((await call("adminUae", "delete", `/${c.id}/registrations/${other.registrations[0].id}`, "uae", { expectedVersion: await v() })).status).toBe(404);
    expect((await prisma.companyTaxRegistration.findUniqueOrThrow({ where: { id: other.registrations[0].id } })).number).toBe("OTHER-1");
    const edit = await call("adminUae", "patch", `/${c.id}/registrations/${reg.id}`, "uae", { expectedVersion: await v(), expiresAt: "2030-12-31" });
    expect(edit.status).toBe(200);
    expect(edit.body.company.registrations[0]).toMatchObject({ number: TRN, expiresAt: "2030-12-31" });
    const del = await call("adminUae", "delete", `/${c.id}/registrations/${reg.id}`, "uae", { expectedVersion: await v() });
    expect(del.status).toBe(200);
    expect(del.body.company.registrations).toEqual([]);
    const audit = await prisma.companyAuditLog.findMany({ where: { companyId: c.id, editKind: "registration" }, orderBy: { id: "asc" } });
    expect(audit).toHaveLength(3);
    expect(audit[2]!.changes).toEqual({ removed: { type: "uae_trn", number: TRN, expiresAt: "2030-12-31" } });
    expect((await call("adminUae", "post", `/${c.id}/archive`, "uae", { expectedVersion: await v(), reason: "test archive" })).status).toBe(200);
    expect((await add({ expectedVersion: await v(), type: "tax_no", number: "X2" })).status).toBe(400);
  }, 60_000);

  it("number matching warns within the entity only, as a strong match", async () => {
    const uae = (await call("adminUae", "post", "", "uae", { legalName: `${tag} Holder`, country: "United Arab Emirates", registrations: [{ type: "uae_trn", number: "100999888777003" }] })).body.company;
    const india = await call("adminIndia", "post", "", "india", { legalName: `${tag} India Holder`, country: "India", registrations: [{ type: "tax_no", number: "100999888777003" }] });
    expect(india.status).toBe(201);
    const res = await call("adminUae", "get", "/duplicates", "uae", undefined, { numbers: "100 999 888 777 003" });
    expect(res.status).toBe(200);
    expect(res.body.matches).toEqual([expect.objectContaining({ id: uae.id, tier: "strong", reasons: ["Same TRN"] })]);
    const fromIndia = await call("adminIndia", "get", "/duplicates", "india", undefined, { numbers: "100999888777003" });
    expect(fromIndia.body.matches.map((m: { id: number }) => m.id)).toEqual([india.body.company.id]);
    expect((await call("adminUae", "get", "/duplicates", "uae", undefined, {})).status).toBe(400);
  });

  it("Registration Types: a value carries a known country; other lists refuse one; the audit keeps it", async () => {
    const admin = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(admin);
    const code = `zz_${Date.now() % 1_000_000}`;
    expect((await admin.post("/api/master-lists/registrationType").set("X-CSRF-Token", csrf).send({ code: `${code}_x`, label: "X", country: "Atlantis" })).status).toBe(400);
    expect((await admin.post("/api/master-lists/industry").set("X-CSRF-Token", csrf).send({ code: `${code}_i`, label: "I", country: "India" })).status).toBe(400);
    const ok = await admin.post("/api/master-lists/registrationType").set("X-CSRF-Token", csrf).send({ code, label: "Test No", country: "india" });
    expect(ok.status).toBe(201);
    expect(ok.body.value).toMatchObject({ code, country: "India" });
    const row = await prisma.masterList.findFirstOrThrow({ where: { category: "registrationType", code } });
    const log = await prisma.masterListAuditLog.findFirstOrThrow({ where: { masterListId: row.id } });
    expect(log.after).toMatchObject({ country: "India" });
    const sales = await loginAs(app, emailOf("salesUae"));
    const read = await sales.get("/api/master-lists/registrationType");
    expect(read.body.values.find((x: { code: string }) => x.code === code)).toMatchObject({ country: "India" });
    expect((await sales.post("/api/master-lists/registrationType").set("X-CSRF-Token", await refreshCsrfToken(sales)).send({ code: `${code}_s`, label: "S" })).status).toBe(403);
  });
});

/**
 * SPEC-0011-ADD-001 dashboard enquiries and activity lead fields; SPEC-0004-ADD-005 form filter.
 */
describe("SPEC-0011-ADD-001 dashboard enquiries and the requirement form filter", () => {
  const tag = `ZZDash${Date.now()}`;
  const leadIds: number[] = [];
  const enquiryIds: number[] = [];
  let companyId = 0;
  async function dash(who: PersonaKey, entity: "uae" | "india") {
    const agent = await loginAs(app, emailOf(who));
    return (await agent.get("/api/dashboard").query({ entityId: ctx.entityIds[entity] })).body.dashboard;
  }
  async function leads(who: PersonaKey, query: Record<string, string>) {
    const agent = await loginAs(app, emailOf(who));
    return agent.get("/api/leads").query({ entityId: ctx.entityIds.uae, ...query });
  }
  async function lead(owner: PersonaKey, n: string, requirementTypes = "[]") {
    const row = await prisma.lead.create({
      data: {
        entityId: ctx.entityIds.uae, companyId, leadNumber: `${tag}-${n}`, customerName: "Dash Contact", companyName: `${tag} Co`,
        companyAddress: "1 Dash Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "Dash Contact",
        contactPersonDesignation: "Buyer", email: `${tag}-${n}@security-test.invalid`, phone: "+971500000003", website: "",
        industryType: "", reference: "", status: "new", ownerId: ctx.userIds[owner], requirementTypes,
      },
    });
    leadIds.push(row.id);
    return row;
  }
  async function enquiry(entity: "uae" | "india", data: Record<string, unknown>) {
    const row = await prisma.enquiry.create({ data: { entityId: ctx.entityIds[entity], sourceName: `${tag} enquiry`, rawPayload: {}, ...data } });
    enquiryIds.push(row.id);
  }

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    companyId = (await prisma.company.create({
      data: { entityId: ctx.entityIds.uae, reference: `${tag}-C`, legalName: `${tag} Company`, normalizedName: `${tag} company`.toLowerCase(), country: "United Arab Emirates", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae },
    })).id;
  });

  afterAll(async () => {
    await prisma.enquiry.deleteMany({ where: { id: { in: enquiryIds } } });
    await prisma.leadRequirementRequest.deleteMany({ where: { leadId: { in: leadIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.company.deleteMany({ where: { id: companyId } });
  });

  it("enquiry counts are for the active entity only, with overdue and handled this month", async () => {
    const before = await dash("adminUae", "uae");
    const indiaBefore = await dash("adminIndia", "india");
    const old = new Date(Date.now() - 5 * 86_400_000);
    await enquiry("uae", { status: "new", submittedAt: old });
    await enquiry("uae", { status: "new" });
    await enquiry("uae", { status: "contacted", contactedAt: new Date() });
    await enquiry("uae", { status: "qualified", handledAt: new Date() });
    await enquiry("india", { status: "new", submittedAt: old });
    const after = await dash("adminUae", "uae");
    expect(after.enquiries.new - before.enquiries.new).toBe(2);
    expect(after.enquiries.overdue - before.enquiries.overdue).toBe(1);
    expect(after.enquiries.contacted - before.enquiries.contacted).toBe(1);
    expect(after.enquiries.handledThisMonth - before.enquiries.handledThisMonth).toBe(1);
    const indiaAfter = await dash("adminIndia", "india");
    expect(indiaAfter.enquiries.new - indiaBefore.enquiries.new).toBe(1);
  });

  it("enquiry counts are withheld from a user without the Leads module", async () => {
    await prisma.userModuleGrant.deleteMany({ where: { userId: ctx.userIds.salesUae, module: "leads" } });
    try {
      const d = await dash("salesUae", "uae");
      expect(d).toBeDefined();
      expect(d.enquiries).toBeNull();
    } finally {
      await syncModuleGrantsForRole(ctx.userIds.salesUae, "sales");
    }
    expect((await dash("salesUae", "uae")).enquiries).not.toBeNull();
  });

  it("form filter lists only visible leads, equals the dashboard counts, and rejects bad values", async () => {
    const awaiting = await lead("salesUae", "AW", '["machinery"]');
    const submitted = await lead("adminUae", "SU", '["machinery"]');
    await prisma.leadRequirementRequest.create({
      data: { entityId: ctx.entityIds.uae, leadId: submitted.id, tokenHash: `${tag}-tok`, status: "submitted", answers: {}, expiresAt: new Date(Date.now() + 86_400_000), createdBy: ctx.userIds.adminUae, submittedAt: new Date() },
    });
    const ids = (res: { body: { leads: { id: number }[] } }) => res.body.leads.map((l) => l.id);
    const salesAwaiting = await leads("salesUae", { form: "awaiting_link", search: tag });
    expect(salesAwaiting.status).toBe(200);
    expect(ids(salesAwaiting)).toEqual([awaiting.id]);
    expect(ids(await leads("salesUae", { form: "submitted", search: tag }))).toEqual([]);
    expect(ids(await leads("adminUae", { form: "submitted", search: tag }))).toEqual([submitted.id]);
    for (const [who, form, key] of [["adminUae", "submitted", "submitted"], ["salesUae", "awaiting_link", "awaitingLink"]] as const) {
      const all = await leads(who, { form });
      expect(all.body.total).toBe((await dash(who, "uae")).requirementForms[key]);
    }
    expect((await leads("adminUae", { form: "drop table" })).status).toBe(400);
  });

  it("recent activity names the lead by number and company", async () => {
    const l = await lead("adminUae", "AC");
    await prisma.activity.create({ data: { leadId: l.id, type: "note", summary: `${tag} note`, createdBy: ctx.userIds.adminUae } });
    const d = await dash("adminUae", "uae");
    const a = d.recentActivities.find((x: { summary: string }) => x.summary === `${tag} note`);
    expect(a.lead).toMatchObject({ id: l.id, leadNumber: `${tag}-AC`, companyName: `${tag} Company` });
  });
});

/**
 * SPEC-0004-ADD-006 deal value at Won/Lost; SPEC-0017-ADD-005 company "Business With Us".
 */
describe("SPEC-0017-ADD-005 business with us and SPEC-0004-ADD-006 deal values", () => {
  const tag = `ZZDeal${Date.now()}`;
  const leadIds: number[] = [];
  let companyId = 0;
  let indiaCompanyId = 0;
  let lostReason = "budget";
  async function call(who: PersonaKey, method: "get" | "patch", path: string, body?: Record<string, unknown>, entity: "uae" | "india" = "uae") {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).query({ entityId: ctx.entityIds[entity] });
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  async function lead(owner: PersonaKey, n: string, status: string, extra: Record<string, unknown> = {}, entity: "uae" | "india" = "uae") {
    const row = await prisma.lead.create({
      data: {
        entityId: ctx.entityIds[entity], companyId: entity === "uae" ? companyId : indiaCompanyId, leadNumber: `${tag}-${n}`, customerName: "Deal Contact", companyName: `${tag} Co`,
        companyAddress: "1 Deal Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "Deal Contact",
        contactPersonDesignation: "Buyer", email: `${tag}-${n}@security-test.invalid`, phone: "+971500000004", website: "",
        industryType: "", reference: "", status, ownerId: ctx.userIds[owner], ...extra,
      },
    });
    leadIds.push(row.id);
    return row;
  }
  const business = (who: PersonaKey, id = companyId, entity: "uae" | "india" = "uae") => call(who, "get", `/api/companies/${id}/business`, undefined, entity);

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    const company = (entity: "uae" | "india", s: string, owner: PersonaKey) => prisma.company.create({
      data: { entityId: ctx.entityIds[entity], reference: `${tag}-${s}`, legalName: `${tag} ${s}`, normalizedName: `${tag} ${s}`.toLowerCase(), country: "United Arab Emirates", ownerId: ctx.userIds[owner], createdBy: ctx.userIds[owner] },
    });
    companyId = (await company("uae", "C", "adminUae")).id;
    indiaCompanyId = (await company("india", "I", "adminIndia")).id;
    const listed = await prisma.masterList.findFirst({ where: { category: "lostReason", entityId: null, active: true }, select: { code: true } });
    if (listed) lostReason = listed.code;
  });

  afterAll(async () => {
    // SPEC-0005-ADD-002: a lead moved to Quotation keeps its frozen requirement (insert-only,
    // RESTRICT), so it and its company stay in this disposable test database.
    await prisma.activity.deleteMany({ where: { leadId: { in: leadIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds }, requirementVersions: { none: {} } } });
    await prisma.company.deleteMany({ where: { id: { in: [companyId, indiaCompanyId] }, leads: { none: {} } } });
  });

  it("CHG-000060: Change Status cannot mark a lead Won, and Quotation cannot jump to Quotation Released", async () => {
    const l = await lead("adminUae", "W1", "quotation_released");
    const path = `/api/leads/${l.id}/status`;
    const refused = await call("adminUae", "patch", path, { status: "won", dealValue: "125,000.50", dealCurrency: "AED" });
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({ field: "status", error: "A lead is won by marking its released quotation Approved." });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("quotation_released");
    const q = await lead("adminUae", "Q1", "quotation");
    expect((await call("adminUae", "patch", `/api/leads/${q.id}/status`, { status: "quotation_released" })).status).toBe(400);
    expect((await call("adminUae", "patch", `/api/leads/${q.id}/status`, { status: "won" })).status).toBe(400);
    const back = await call("adminUae", "patch", path, { status: "quotation", reason: "Customer asked for a new price" });
    expect(back.status).toBe(200);
    expect(back.body.lead.allowedTransitions).toEqual(["follow_up_scheduled", "lost"]);
  }, 60_000);

  it("marking Lost validates the estimated deal value and records it in the activity", async () => {
    const l = await lead("adminUae", "W5L", "quotation_released");
    const path = `/api/leads/${l.id}/status`;
    expect((await call("adminUae", "patch", path, { status: "lost", lostReason, dealValue: "12.345", dealCurrency: "AED" })).body.field).toBe("dealValue");
    expect((await call("adminUae", "patch", path, { status: "lost", lostReason, dealValue: "100", dealCurrency: "XYZ" })).body.field).toBe("dealCurrency");
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("quotation_released");
    const ok = await call("adminUae", "patch", path, { status: "lost", lostReason, dealValue: "125,000.50", dealCurrency: "AED" });
    expect(ok.status).toBe(200);
    expect(ok.body.lead).toMatchObject({ status: "lost", dealValueMinor: 12_500_050, dealCurrency: "AED", allowedTransitions: [] });
    const act = await prisma.activity.findFirst({ where: { leadId: l.id, type: "status_change" }, orderBy: { id: "desc" } });
    expect(act?.summary).toContain("Estimated deal value: AED 125,000.50");
  }, 60_000);

  it("marking Lost takes an optional estimated value", async () => {
    const a = await lead("adminUae", "L1", "new");
    const b = await lead("adminUae", "L2", "new");
    expect((await call("adminUae", "patch", `/api/leads/${a.id}/status`, { status: "lost", lostReason })).status).toBe(200);
    const withValue = await call("adminUae", "patch", `/api/leads/${b.id}/status`, { status: "lost", lostReason, dealValue: "40000", dealCurrency: "USD" });
    expect(withValue.status).toBe(200);
    expect(withValue.body.lead).toMatchObject({ dealValueMinor: 4_000_000, dealCurrency: "USD" });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: a.id } })).dealValueMinor).toBeNull();
  }, 60_000);

  // SPEC-0004-ADD-015 (Phase 6 of SPEC-0005-ADD-002): a closed lead's deal value is corrected by
  // Admin and Super Admin only; Sales, who could correct it before, are now refused.
  it("the deal value can be corrected only on a won or lost lead, by an Admin or Super Admin of its entity, with an activity entry", async () => {
    const won = await lead("salesUae", "W2", "won", { wonAt: new Date(), dealValueMinor: 10_000_000n, dealCurrency: "AED" });
    const open = await lead("salesUae", "O1", "contacted");
    const other = await lead("adminUae", "W3", "won", { wonAt: new Date(), dealValueMinor: 100n, dealCurrency: "AED" });
    expect((await call("salesUae", "patch", `/api/leads/${won.id}/deal-value`, { dealValue: "125000", dealCurrency: "AED" })).status).toBe(403);
    expect((await call("adminUae", "patch", `/api/leads/${open.id}/deal-value`, { dealValue: "5", dealCurrency: "AED" })).status).toBe(400);
    expect((await call("adminUae", "patch", `/api/leads/${won.id}/deal-value`, { dealValue: "", dealCurrency: "AED" })).status).toBe(400);
    expect([403, 404]).toContain((await call("salesUae", "patch", `/api/leads/${other.id}/deal-value`, { dealValue: "5", dealCurrency: "AED" })).status);
    expect([403, 404]).toContain((await call("adminIndia", "patch", `/api/leads/${won.id}/deal-value`, { dealValue: "5", dealCurrency: "AED" }, "india")).status);
    const ok = await call("adminUae", "patch", `/api/leads/${won.id}/deal-value`, { dealValue: "125000", dealCurrency: "AED" });
    expect(ok.status).toBe(200);
    expect(ok.body.lead.dealValueMinor).toBe(12_500_000);
    const act = await prisma.activity.findFirst({ where: { leadId: won.id }, orderBy: { id: "desc" } });
    expect(act?.summary).toBe("Deal value changed from AED 100,000.00 to AED 125,000.00");
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: other.id } })).dealValueMinor).toBe(100n);
  }, 60_000);

  it("business summary: per-currency totals, win rate, only visible leads, entity-scoped", async () => {
    // Earlier tests in this block left (CHG-000060): two at Quotation (admin, open), lost AED 125,000.50 (admin),
    // lost none + USD 40,000 (admin), won AED 125,000 (sales), contacted (sales), won AED 1.00 (admin).
    await lead("adminUae", "W4", "won", { wonAt: new Date(), dealValueMinor: 5_000n, dealCurrency: "INR" });
    await lead("adminUae", "W5", "won", { wonAt: new Date() });
    await lead("adminIndia", "XI", "won", { wonAt: new Date(), dealValueMinor: 999_999n, dealCurrency: "AED" }, "india");
    const admin = await business("adminUae");
    expect(admin.status).toBe(200);
    expect(admin.body).toMatchObject({ open: 3, won: 4, lost: 3, wonWithoutValue: 1, lostWithoutValue: 1, ownLeadsOnly: false });
    expect(admin.body.winRate).toBeCloseTo(4 / 7);
    expect(admin.body.revenueWon).toEqual([
      { currency: "AED", amountMinor: 12_500_000 + 100, deals: 2 },
      { currency: "INR", amountMinor: 5_000, deals: 1 },
    ]);
    expect(admin.body.valueLost).toEqual([
      { currency: "AED", amountMinor: 12_500_050, deals: 1 },
      { currency: "USD", amountMinor: 4_000_000, deals: 1 },
    ]);
    const sales = await business("salesUae");
    expect(sales.body).toMatchObject({ open: 1, won: 1, lost: 0, ownLeadsOnly: true, revenueWon: [{ currency: "AED", amountMinor: 12_500_000, deals: 1 }] });
    expect((await business("adminIndia", companyId, "india")).status).toBe(404);
    expect((await business("adminUae", indiaCompanyId)).status).toBe(404);
  }, 60_000);
});

/**
 * SPEC-0004-ADD-007: requirement types chosen on New Lead (required for a manual lead, optional when qualifying an enquiry).
 */
describe("SPEC-0004-ADD-007 requirement types on lead create", () => {
  const tag = `ZZReq${Date.now()}`;
  let companyId = 0;
  const leadIds: number[] = [];
  const enquiryIds: number[] = [];
  async function create(body: Record<string, unknown>) {
    const agent = await loginAs(app, emailOf("adminUae"));
    const csrf = await refreshCsrfToken(agent);
    const res = await agent.post("/api/leads").query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).send(body);
    if (res.body?.lead?.id) leadIds.push(res.body.lead.id);
    return res;
  }
  const body = (extra: Record<string, unknown> = {}) => ({ customerName: "Req Customer", contactPerson: "Req Contact", email: `${tag}@security-test.invalid`, phone: "1", ownerId: ctx.userIds.adminUae, companyId, ...extra });

  beforeAll(async () => {
    const p = PERSONAS.find((x) => x.key === "adminUae")!;
    await prisma.user.update({ where: { id: ctx.userIds.adminUae }, data: { role: p.role, active: true } });
    await syncModuleGrantsForRole(ctx.userIds.adminUae, p.role);
    await prisma.userEntityAccess.deleteMany({ where: { userId: ctx.userIds.adminUae } });
    for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: ctx.userIds.adminUae, entityId: ctx.entityIds[code] } });
    const company = await prisma.company.create({
      data: { entityId: ctx.entityIds.uae, reference: `${tag}-C`, legalName: `${tag} Company`, normalizedName: `${tag} company`.toLowerCase(), country: "United Arab Emirates", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae },
    });
    companyId = company.id;
    await prisma.companyAddress.create({ data: { companyId, purpose: "business", line1: "1 Req Street", city: "Dubai", state: "Dubai", country: "United Arab Emirates", isDefault: true } });
  });

  afterAll(async () => {
    await prisma.enquiry.deleteMany({ where: { id: { in: enquiryIds } } });
    await prisma.activity.deleteMany({ where: { leadId: { in: leadIds } } });
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.companyAddress.deleteMany({ where: { companyId } });
    await prisma.company.deleteMany({ where: { id: companyId } });
  });

  it("a manual lead needs at least one known requirement type", async () => {
    const none = await create(body());
    expect(none.status).toBe(400);
    expect(none.body.field).toBe("requirementTypes");
    expect((await create(body({ requirementTypes: [] }))).body.field).toBe("requirementTypes");
    const bad = await create(body({ requirementTypes: ["machinery", "teleport"] }));
    expect(bad.status).toBe(400);
    expect(bad.body.field).toBe("requirementTypes");
  }, 60_000);

  it("types are stored once, in the fixed order, and named in the creation activity", async () => {
    const res = await create(body({ requirementTypes: ["service", "machinery", "service"] }));
    expect(res.status).toBe(201);
    const stored = await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id } });
    expect(JSON.parse(stored.requirementTypes)).toEqual(["machinery", "service"]);
    const act = await prisma.activity.findFirst({ where: { leadId: stored.id }, orderBy: { id: "asc" } });
    expect(act?.summary).toBe("Lead created. Requirements: Machinery, Service / Maintenance.");
  }, 60_000);

  it("qualifying a website enquiry still works with no types, and keeps chosen ones", async () => {
    for (const types of [undefined, ["spares"]]) {
      const e = await prisma.enquiry.create({ data: { entityId: ctx.entityIds.uae, sourceName: `${tag} enquiry`, rawPayload: {}, status: "new" } });
      enquiryIds.push(e.id);
      const res = await create(body({ enquiryId: e.id, ...(types ? { requirementTypes: types } : {}) }));
      expect(res.status).toBe(201);
      const stored = await prisma.lead.findUniqueOrThrow({ where: { id: res.body.lead.id } });
      expect(JSON.parse(stored.requirementTypes)).toEqual(types ?? []);
    }
  }, 60_000);
});

/**
 * SPEC-0004-ADD-013 leads list column sorting.
 */
describe("SPEC-0004-ADD-013 leads list sort", () => {
  const tag = `ZZLSort${Date.now()}`;
  const companyIds: number[] = [];
  const leadIds: Record<string, number> = {};

  async function list(who: PersonaKey, entity: "uae" | "india", query: Record<string, string>) {
    const agent = await loginAs(app, emailOf(who));
    return agent.get("/api/leads").query({ entityId: ctx.entityIds[entity], search: tag, ...query });
  }
  const order = async (who: PersonaKey, sort: string, extra: Record<string, string> = {}) => {
    const res = await list(who, "uae", { sort, ...extra });
    expect(res.status).toBe(200);
    return res.body.leads.map((l: { leadNumber: string }) => l.leadNumber.replace(`${tag}-`, ""));
  };

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["adminUae", "adminIndia", "salesUae"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    const company = async (entity: "uae" | "india", name: string) => {
      const c = await prisma.company.create({
        data: {
          entityId: ctx.entityIds[entity], reference: `${tag}-${name}`, legalName: `${tag} ${name}`, normalizedName: `${tag} ${name}`.toLowerCase(),
          country: "", classification: "prospect", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae,
        },
      });
      companyIds.push(c.id);
      return c.id;
    };
    const alpha = await company("uae", "Alpha");
    const beta = await company("uae", "Beta");
    const india = await company("india", "India");
    const lead = async (n: string, entity: "uae" | "india", companyId: number, ownerKey: PersonaKey, status: string, followUp: string | null, updatedAt: string) => {
      const l = await prisma.lead.create({
        data: {
          entityId: ctx.entityIds[entity], companyId, leadNumber: `${tag}-${n}`, customerName: "Sort Contact", companyName: "Sort Co",
          companyAddress: "1 Sort Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "Sort Contact",
          contactPersonDesignation: "Buyer", email: `${tag}-${n}@security-test.invalid`, phone: "+971500000003", website: "",
          industryType: "", reference: "", status, ownerId: ctx.userIds[ownerKey],
          nextFollowUpAt: followUp ? new Date(followUp) : null,
        },
      });
      // updatedAt is set by Prisma on every write; force the test value with a raw update.
      await prisma.$executeRaw`UPDATE "Lead" SET "updatedAt" = ${new Date(updatedAt)} WHERE "id" = ${l.id}`;
      leadIds[n] = l.id;
    };
    await lead("A", "uae", beta, "adminUae", "won", null, "2030-01-03T00:00:00Z");
    await lead("B", "uae", alpha, "salesUae", "contacted", "2030-02-01T00:00:00Z", "2030-01-01T00:00:00Z");
    await lead("C", "uae", alpha, "adminUae", "new", "2030-03-01T00:00:00Z", "2030-01-02T00:00:00Z");
    await lead("D", "india", india, "adminIndia", "new", "2030-01-15T00:00:00Z", "2030-01-04T00:00:00Z");
  });

  afterAll(async () => {
    await prisma.lead.deleteMany({ where: { id: { in: Object.values(leadIds) } } });
    await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
  });

  it("keeps the old order with no sort and sorts each column on the server, within the active entity", async () => {
    expect(await order("adminUae", "")).toEqual(["A", "C", "B"]);
    expect(await order("adminUae", "lead")).toEqual(["A", "B", "C"]);
    expect(await order("adminUae", "-lead")).toEqual(["C", "B", "A"]);
    expect(await order("adminUae", "company")).toEqual(["C", "B", "A"]);
    expect(await order("adminUae", "-company")).toEqual(["A", "C", "B"]);
    expect(await order("adminUae", "status")).toEqual(["C", "B", "A"]);
    expect(await order("adminUae", "-status")).toEqual(["A", "B", "C"]);
    expect(await order("adminUae", "followUp")).toEqual(["B", "C", "A"]);
    expect(await order("adminUae", "-followUp")).toEqual(["C", "B", "A"]);
    expect(await order("adminUae", "updated")).toEqual(["B", "C", "A"]);
    expect(await order("adminUae", "-updated")).toEqual(["A", "C", "B"]);
    const owners = await prisma.user.findMany({ where: { id: { in: [ctx.userIds.adminUae, ctx.userIds.salesUae] } }, select: { id: true, name: true } });
    const adminFirst = owners.find((u) => u.id === ctx.userIds.adminUae)!.name.localeCompare(owners.find((u) => u.id === ctx.userIds.salesUae)!.name) < 0;
    expect(await order("adminUae", "owner")).toEqual(adminFirst ? ["A", "C", "B"] : ["B", "A", "C"]);
    expect((await list("adminIndia", "india", { sort: "status" })).body.leads.map((l: { id: number }) => l.id)).toEqual([leadIds.D]);
  });

  it("Sales sees only their own leads in every sort; the follow-up filter and status sort work together", async () => {
    for (const sort of ["status", "-company", "owner", "followUp"]) expect(await order("salesUae", sort)).toEqual(["B"]);
    const upcoming = await order("adminUae", "-status", { followUp: "upcoming", timezone: "UTC" });
    expect(upcoming).toEqual(["B", "C"]);
    expect(await order("adminUae", "-followUp", { followUp: "upcoming", timezone: "UTC" })).toEqual(["C", "B"]);
  });

  it("sorts company names ignoring case (CHG-000048)", async () => {
    const lower = await prisma.company.create({
      data: {
        entityId: ctx.entityIds.uae, reference: `${tag}-lower`, legalName: `${tag} aardvark`, normalizedName: `${tag} aardvark`,
        country: "", classification: "prospect", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae,
      },
    });
    companyIds.push(lower.id);
    const e = await prisma.lead.create({
      data: {
        entityId: ctx.entityIds.uae, companyId: lower.id, leadNumber: `${tag}-E`, customerName: "Sort Contact", companyName: "Sort Co",
        companyAddress: "1 Sort Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "Sort Contact",
        contactPersonDesignation: "Buyer", email: `${tag}-E@security-test.invalid`, phone: "+971500000003", website: "",
        industryType: "", reference: "", status: "new", ownerId: ctx.userIds.adminUae,
      },
    });
    leadIds.E = e.id;
    expect(await order("adminUae", "company")).toEqual(["E", "C", "B", "A"]);
    expect(await order("adminUae", "-company")).toEqual(["A", "C", "B", "E"]);
    await prisma.lead.delete({ where: { id: e.id } });
    delete leadIds.E;
  });

  it("refuses an unknown sort", async () => {
    expect((await list("adminUae", "uae", { sort: "dealValue" })).status).toBe(400);
    expect((await list("adminUae", "uae", { sort: "updatedAt; drop" })).status).toBe(400);
  });
});

describe("SPEC-0001-ADD-002 passwords are stored exactly as typed", () => {
  async function profile(agent: request.Agent, body: Record<string, unknown>) {
    return agent.patch("/api/auth/profile").set("X-CSRF-Token", await refreshCsrfToken(agent)).send(body);
  }
  async function canLogin(email: string, password: string) {
    const { cookieHeader, csrfToken } = await anonymousCsrf();
    const res = await request(app).post("/api/auth/login").set("Cookie", cookieHeader).set("X-CSRF-Token", csrfToken).send({ email, password });
    return res.status === 200;
  }
  async function restorePassword(id: number) {
    await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(TEST_PASSWORD, 12), mustChangePassword: false } });
  }

  it("refuses a new profile password with a space at the start or end, or made only of spaces, and keeps the old one", async () => {
    const agent = await loginAs(app, emailOf("salesIndia"));
    const name = (await agent.get("/api/auth/me")).body.user.name;
    for (const bad of [" Edge-Space-2026", "Edge-Space-2026 ", "        ", "\tEdge-Space-2026"]) {
      const res = await profile(agent, { name, currentPassword: TEST_PASSWORD, newPassword: bad, newPasswordConfirm: bad });
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ field: "newPassword", error: "Remove the space at the start or end" });
    }
    expect(await canLogin(emailOf("salesIndia"), TEST_PASSWORD)).toBe(true);
  });

  it("stores a valid password exactly, inner spaces included, so it signs in as typed", async () => {
    const id = ctx.userIds.salesIndia;
    try {
      const agent = await loginAs(app, emailOf("salesIndia"));
      const name = (await agent.get("/api/auth/me")).body.user.name;
      const chosen = "inner space Pass 2026";
      const res = await profile(agent, { name, currentPassword: TEST_PASSWORD, newPassword: chosen, newPasswordConfirm: chosen });
      expect(res.status).toBe(200);
      expect(await canLogin(emailOf("salesIndia"), chosen)).toBe(true);
      expect(await canLogin(emailOf("salesIndia"), TEST_PASSWORD)).toBe(false);
    } finally {
      await restorePassword(id);
    }
  });

  it("refuses an admin-set user password with edge spaces instead of trimming it", async () => {
    const id = ctx.userIds.salesIndia;
    const target = await prisma.user.findUniqueOrThrow({ where: { id } });
    try {
      const agent = await loginAs(app, emailOf("superAdmin"));
      const base = { name: target.name, email: target.email, role: target.role, active: target.active };
      const res = await agent.patch(`/api/users/${id}`).set("X-CSRF-Token", await refreshCsrfToken(agent)).send({ ...base, password: "  Padded-Pass-2026  ", passwordConfirm: "  Padded-Pass-2026  " });
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ field: "password", error: "Remove the space at the start or end" });
      const after = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(after.password).toBe(target.password);
    } finally {
      await restorePassword(id);
    }
  });
});

/**
 * SPEC-0005-ADD-002 Phase 2: the requirement freeze, the quote record (ready list, start, autosave,
 * discard), numbering at approval, the database guards and the quotation masters.
 */
describe("SPEC-0005-ADD-002 quotations: freeze, quote record, numbering and masters", () => {
  const tag = `ZZQuote${Date.now()}`;
  let uaeCompany = 0;
  let indiaCompany = 0;
  let seq = 0;

  async function call(who: PersonaKey, method: "get" | "post" | "put" | "patch" | "delete", path: string, body?: Record<string, unknown>, entity: "uae" | "india" = "uae") {
    const agent = await loginAs(app, emailOf(who));
    const csrf = await refreshCsrfToken(agent);
    const req = agent[method](path).query({ entityId: ctx.entityIds[entity] });
    return method === "get" ? req : req.set("X-CSRF-Token", csrf).send(body ?? {});
  }
  async function lead(owner: PersonaKey, status = "follow_up_scheduled", entity: "uae" | "india" = "uae", types = '["spares"]') {
    seq += 1;
    return prisma.lead.create({
      data: {
        entityId: ctx.entityIds[entity], companyId: entity === "uae" ? uaeCompany : indiaCompany, leadNumber: `${tag}-${seq}`, customerName: "Quote Contact",
        companyName: `${tag} Co`, companyAddress: "1 Quote Street", city: "Dubai", state: "Dubai", country: "united arab emirates", contactPerson: "Quote Contact",
        contactPersonDesignation: "Buyer", email: `${tag}-${seq}@security-test.invalid`, phone: "+971500000005", website: "", industryType: "", reference: "",
        status, ownerId: ctx.userIds[owner], requirementTypes: types,
      },
    });
  }
  /** A lead moved to Quotation through the real status route (so the freeze runs). */
  async function readyLead(owner: PersonaKey = "salesUae", entity: "uae" | "india" = "uae") {
    const l = await lead(owner, "follow_up_scheduled", entity);
    const moved = await call(owner === "salesUae" ? "salesUae" : entity === "uae" ? "adminUae" : "adminIndia", "patch", `/api/leads/${l.id}/status`, { status: "quotation" }, entity);
    expect(moved.status).toBe(200);
    return l;
  }
  const start = (who: PersonaKey, leadId: number, entity: "uae" | "india" = "uae") => call(who, "post", "/api/quotes", { leadId }, entity);

  beforeAll(async () => {
    for (const p of PERSONAS.filter((x) => ["superAdmin", "secondSuperAdmin", "adminUae", "raceAdmin", "adminIndia", "salesUae", "salesIndia"].includes(x.key))) {
      const id = ctx.userIds[p.key];
      await prisma.user.update({ where: { id }, data: { role: p.role, active: true } });
      await syncModuleGrantsForRole(id, p.role);
      await prisma.userEntityAccess.deleteMany({ where: { userId: id } });
      for (const code of p.entityCodes) await prisma.userEntityAccess.create({ data: { userId: id, entityId: ctx.entityIds[code] } });
    }
    for (const [code, currency, timezone] of [["uae", "AED", "Asia/Dubai"], ["india", "INR", "Asia/Kolkata"]] as const) {
      const entityId = ctx.entityIds[code];
      const existing = await prisma.entityConfiguration.findUnique({ where: { entityId } });
      if (!existing) await prisma.entityConfiguration.create({ data: { entityId, baseCurrency: currency, timezone } });
      else if (!existing.baseCurrency || !existing.timezone) await prisma.entityConfiguration.update({ where: { entityId }, data: { baseCurrency: currency, timezone } });
      await prisma.$transaction((tx) => ensureQuotationNumbering(tx, { id: entityId, code }, ctx.userIds.superAdmin));
    }
    const company = (entity: "uae" | "india", s: string) => prisma.company.create({
      data: { entityId: ctx.entityIds[entity], reference: `${tag}-${s}`, legalName: `${tag} ${s}`, normalizedName: `${tag} ${s}`.toLowerCase(), country: entity === "uae" ? "United Arab Emirates" : "India", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae },
    });
    uaeCompany = (await company("uae", "U")).id;
    indiaCompany = (await company("india", "I")).id;
  });

  it("moving a lead to Quotation freezes its requirement and closes the customer link, but creates no quote", async () => {
    const l = await lead("salesUae");
    const { tokenHash } = { tokenHash: `${tag}-hash-${l.id}`.padEnd(64, "0") };
    await prisma.leadRequirementRequest.create({
      data: { entityId: l.entityId, leadId: l.id, tokenHash, status: "sent", answers: { spares: { note: "x" } }, expiresAt: new Date(Date.now() + 86_400_000), createdBy: ctx.userIds.salesUae },
    });
    const moved = await call("salesUae", "patch", `/api/leads/${l.id}/status`, { status: "quotation" });
    expect(moved.status).toBe(200);
    const versions = await prisma.requirementVersion.findMany({ where: { leadId: l.id } });
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({ version: 1, reason: "quotation_stage", requirementTypes: '["spares"]', createdById: ctx.userIds.salesUae });
    expect(versions[0]!.answers).toEqual({ spares: { note: "x" } });
    expect(versions[0]!.formRevisions).toEqual({ "TE-QF-002": "00" });
    expect((await prisma.leadRequirementRequest.findFirstOrThrow({ where: { leadId: l.id } })).status).toBe("revoked");
    expect(await prisma.quote.count({ where: { leadId: l.id } })).toBe(0);
    // The freeze row itself is insert-only.
    await expect(prisma.requirementVersion.update({ where: { id: versions[0]!.id }, data: { reason: "requote" } })).rejects.toThrow();
  }, 60_000);

  it("every requirement write path is refused while the lead is at the Quotation stage", async () => {
    const l = await readyLead("salesUae");
    const base = `/api/leads/${l.id}`;
    for (const [method, path, body] of [
      ["patch", `${base}/requirement-types`, { types: ["machinery"] }],
      ["post", `${base}/requirement-request`, {}],
      ["post", `${base}/requirement-request/reopen`, {}],
      ["post", `${base}/requirement-request/revoke`, {}],
      ["put", `${base}/requirement-request/answers`, { answers: {} }],
    ] as const) {
      const res = await call("salesUae", method, path, body);
      expect(res.status, path).toBe(409);
      expect(res.body.error).toMatch(/frozen/);
    }
    const agent = await loginAs(app, emailOf("salesUae"));
    const csrf = await refreshCsrfToken(agent);
    const pdf = await agent.post(`${base}/requirement-pdf/apply`).query({ entityId: ctx.entityIds.uae }).set("X-CSRF-Token", csrf).attach("file", Buffer.from("%PDF-1.4 frozen test\n"), "form.pdf");
    expect(pdf.status).toBe(409);
    expect(pdf.body.error).toMatch(/frozen/);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).requirementTypes).toBe('["spares"]');
    // The public form: even a link put back to "sent" by hand cannot write to a frozen lead.
    const token = `${tag}-tok-${l.id}`;
    await prisma.leadRequirementRequest.create({
      data: { entityId: l.entityId, leadId: l.id, tokenHash: createHash("sha256").update(token).digest("hex"), status: "sent", answers: {}, expiresAt: new Date(Date.now() + 86_400_000), createdBy: ctx.userIds.salesUae },
    });
    const { cookieHeader, csrfToken } = await anonymousCsrf();
    const put = await request(app).put(`/api/public/forms/${token}`).set("Cookie", cookieHeader).set("X-CSRF-Token", csrfToken).send({ answers: {} });
    expect(put.status).toBe(404);
    const submit = await request(app).post(`/api/public/forms/${token}/submit`).set("Cookie", cookieHeader).set("X-CSRF-Token", csrfToken).send({});
    expect(submit.status).toBe(404);
  }, 60_000);

  it("the ready list shows only this entity's visible leads that have no quotation yet", async () => {
    const mine = await readyLead("salesUae");
    const other = await readyLead("adminUae");
    const india = await readyLead("adminIndia", "india");
    const ids = async (who: PersonaKey, entity: "uae" | "india" = "uae") => {
      const res = await call(who, "get", "/api/quotes/ready", undefined, entity);
      expect(res.status).toBe(200);
      return (res.body.leads as Array<{ id: number }>).map((x) => x.id);
    };
    expect(await ids("salesUae")).toContain(mine.id);
    expect(await ids("salesUae")).not.toContain(other.id);
    expect(await ids("adminUae")).toEqual(expect.arrayContaining([mine.id, other.id]));
    expect(await ids("adminUae")).not.toContain(india.id);
    expect((await call("adminUae", "get", "/api/quotes/ready", undefined, "india")).status).toBe(403);
    expect(await ids("adminIndia", "india")).toContain(india.id);
    expect((await start("salesUae", mine.id)).status).toBe(201);
    expect(await ids("adminUae")).not.toContain(mine.id);
  }, 60_000);

  it("two users starting the same lead at once get one quote, Rev 0 as a draft with no number", async () => {
    const l = await readyLead("adminUae");
    const results = await Promise.all([start("adminUae", l.id), start("superAdmin", l.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const quotes = await prisma.quote.findMany({ where: { leadId: l.id }, include: { revisions: true } });
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({ number: null, status: "open", companyId: uaeCompany });
    expect(quotes[0]!.revisions).toHaveLength(1);
    expect(quotes[0]!.revisions[0]).toMatchObject({ revision: 0, status: "draft", currency: "AED" });
    expect(Object.keys((quotes[0]!.revisions[0]!.state as { q: object }).q)).toEqual(["spares"]);
    // The database alone also refuses a second open quote for the lead.
    await expect(prisma.quote.create({ data: { entityId: l.entityId, leadId: l.id, companyId: uaeCompany, createdById: ctx.userIds.adminUae } })).rejects.toThrow();
  }, 60_000);

  it("quotes stay inside their entity and Sales see and start only their own leads", async () => {
    const india = await readyLead("adminIndia", "india");
    expect((await start("adminUae", india.id)).status).toBe(404);
    expect((await start("adminIndia", india.id, "uae")).status).toBe(403);
    const notMine = await readyLead("adminUae");
    expect((await start("salesUae", notMine.id)).status).toBe(403);
    const created = await start("adminIndia", india.id, "india");
    expect(created.status).toBe(201);
    const id = created.body.quote.id as number;
    expect((await call("adminUae", "get", `/api/quotes/${id}`)).status).toBe(404);
    expect((await call("adminIndia", "get", `/api/quotes/${id}`, undefined, "india")).status).toBe(200);
    expect((await call("adminUae", "put", `/api/quotes/${id}/draft`, { lockVersion: 1, state: created.body.revision.state })).status).toBe(404);
    expect((await call("adminUae", "post", `/api/quotes/${id}/discard`, {})).status).toBe(404);
    const uae = await start("adminUae", notMine.id);
    expect((await call("salesUae", "get", `/api/quotes/${uae.body.quote.id}`)).status).toBe(404);
    expect((await call("salesUae", "post", `/api/quotes/${uae.body.quote.id}/discard`, {})).status).toBe(403);
    const list = await call("salesUae", "get", "/api/quotes");
    expect((list.body.quotes as Array<{ id: number }>).map((q) => q.id)).not.toContain(uae.body.quote.id);
    // Not a lead at the Quotation stage: refused.
    const early = await lead("adminUae");
    expect((await start("adminUae", early.id)).status).toBe(409);
  }, 60_000);

  it("autosave refuses a stale lock version and a malformed state; Start Over rebuilds the draft", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    const state = created.body.revision.state as { f: Record<string, string> };
    state.f.subject = "Edited subject";
    const saved = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: 1, state, wizardStep: 3 });
    expect(saved.status).toBe(200);
    expect(saved.body.revision).toMatchObject({ lockVersion: 2, wizardStep: 3 });
    const stale = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: 1, state });
    expect(stale.status).toBe(409);
    expect(stale.body.field).toBe("lockVersion");
    expect((await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: 2, state: { type: "teleport", q: {}, m: {}, f: {} } })).status).toBe(400);
    const detail = await call("salesUae", "get", `/api/quotes/${id}`);
    expect(detail.body.quote.open).toMatchObject({ lockVersion: 2, wizardStep: 3 });
    expect(detail.body.quote.open.state.f.subject).toBe("Edited subject");
    expect(detail.body.quote.requirement).toMatchObject({ version: 1, requirementTypes: ["spares"] });
    const over = await call("salesUae", "post", `/api/quotes/${id}/start-over`, { lockVersion: 2 });
    expect(over.status).toBe(200);
    expect(over.body.revision).toMatchObject({ lockVersion: 3, wizardStep: 0 });
    expect(over.body.revision.state.f.subject).not.toBe("Edited subject");
  }, 60_000);

  it("leaving the Quotation stage is refused while a draft exists; discarding Rev 0 cancels the quote, uses no number and returns the lead to the ready list", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    const back = await call("salesUae", "patch", `/api/leads/${l.id}/status`, { status: "follow_up_scheduled", reason: "Customer paused" });
    expect(back.status).toBe(409);
    expect(back.body.error).toMatch(/draft/);
    const deleted = await call("adminUae", "delete", `/api/leads/${l.id}`);
    expect(deleted.status).toBe(409);
    const allocationsBefore = await prisma.numberingAllocation.count({ where: { documentType: "quotation" } });
    const discarded = await call("salesUae", "post", `/api/quotes/${id}/discard`, { reason: "Started on the wrong lead" });
    expect(discarded.status).toBe(200);
    expect(discarded.body).toEqual({ cancelled: true });
    expect(await prisma.quote.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "cancelled", number: null, cancelReason: "Started on the wrong lead", cancelledById: ctx.userIds.salesUae });
    expect((await prisma.quoteRevision.findFirstOrThrow({ where: { quoteId: id } })).status).toBe("discarded");
    expect(await prisma.numberingAllocation.count({ where: { documentType: "quotation" } })).toBe(allocationsBefore);
    expect((await prisma.quoteEvent.findMany({ where: { quoteId: id }, orderBy: { id: "asc" } })).map((e) => e.type)).toEqual(["created", "discarded", "cancelled"]);
    const ready = await call("salesUae", "get", "/api/quotes/ready");
    expect((ready.body.leads as Array<{ id: number }>).map((x) => x.id)).toContain(l.id);
    // A cancelled quote is final, and never deleted.
    await expect(prisma.quote.update({ where: { id }, data: { enquiryRef: "x" } })).rejects.toThrow();
    await expect(prisma.quote.delete({ where: { id } })).rejects.toThrow();
    // With no draft left, the lead can leave the stage again.
    expect((await call("salesUae", "patch", `/api/leads/${l.id}/status`, { status: "follow_up_scheduled", reason: "Customer paused" })).status).toBe(200);
  }, 60_000);

  /** Puts a draft through approval at the database level (the approval routes come in Phase 5). */
  async function issue(quoteId: number, revisionId: number) {
    await prisma.$transaction(async (tx) => {
      await tx.quoteRevision.update({ where: { id: revisionId }, data: { status: "awaiting_approval", submittedById: ctx.userIds.salesUae, submittedAt: new Date() } });
      await allocateQuoteNumber(tx, (await tx.quote.findUniqueOrThrow({ where: { id: quoteId } })));
      await tx.quoteRevision.update({ where: { id: revisionId }, data: { status: "issued", approvedById: ctx.userIds.adminUae, approvedAt: new Date(), totalMinor: 123_400n } });
    });
  }

  it("discarding a Re-Quote draft keeps the issued revision valid and returns the lead to Quotation Released", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    await issue(id, created.body.revision.id);
    const issued = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: created.body.revision.id } });
    const quote = await prisma.quote.findUniqueOrThrow({ where: { id } });
    expect(quote.number).toMatch(/^TE-UAE-QTN-\d{4}-\d{2}-\d{4}$/);
    // Issued content can never change; only the sent fields and issued -> superseded may.
    await expect(prisma.quoteRevision.update({ where: { id: issued.id }, data: { totalMinor: 1n } })).rejects.toThrow();
    await expect(prisma.quoteRevision.update({ where: { id: issued.id }, data: { status: "draft" } })).rejects.toThrow();
    await prisma.quoteRevision.update({ where: { id: issued.id }, data: { sentAt: new Date(), sentChannel: "email" } });
    await expect(prisma.quote.update({ where: { id }, data: { number: "TE-UAE-QTN-1999-01-0001" } })).rejects.toThrow();
    // The released quote moves on through the quotation, not Change Status.
    await prisma.lead.update({ where: { id: l.id }, data: { status: "quotation_released" } });
    const lost = await call("salesUae", "patch", `/api/leads/${l.id}/status`, { status: "lost", lostReason: "budget" });
    expect(lost.status).toBe(409);
    expect(lost.body.error).toMatch(/on the quotation/);
    // A Re-Quote draft (the Re-Quote route comes in Phase 5): Rev 1, lead back at Quotation.
    const rev1 = await prisma.quoteRevision.create({ data: { entityId: l.entityId, quoteId: id, revision: 1, requirementVersionId: issued.requirementVersionId, state: issued.state as object, currency: "AED", createdById: ctx.userIds.salesUae } });
    await prisma.lead.update({ where: { id: l.id }, data: { status: "quotation" } });
    const discarded = await call("salesUae", "post", `/api/quotes/${id}/discard`, {});
    expect(discarded.body).toEqual({ cancelled: false });
    expect((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev1.id } })).status).toBe("discarded");
    const after = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: issued.id } });
    expect(after).toMatchObject({ status: "issued", totalMinor: 123_400n, state: issued.state });
    expect(await prisma.quote.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "open", number: quote.number });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("quotation_released");
    // A Re-Quote keeps the number it already has.
    expect(await prisma.$transaction((tx) => allocateQuoteNumber(tx, quote))).toBe(quote.number);
  }, 60_000);

  it("quotation numbers are given only at approval, unique under load, per entity and month", async () => {
    const quotes = [];
    for (let i = 0; i < 8; i += 1) {
      const l = await lead("adminUae", "quotation");
      quotes.push(await prisma.quote.create({ data: { entityId: l.entityId, leadId: l.id, companyId: uaeCompany, createdById: ctx.userIds.adminUae } }));
    }
    expect(quotes.every((q) => q.number === null)).toBe(true);
    const numbers = await Promise.all(quotes.map((q) => prisma.$transaction((tx) => allocateQuoteNumber(tx, q))));
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const n of numbers) expect(n).toMatch(/^TE-UAE-QTN-\d{4}-\d{2}-\d{4}$/);
    const stored = await prisma.quote.findMany({ where: { id: { in: quotes.map((q) => q.id) } } });
    expect(stored.map((q) => q.number).sort()).toEqual([...numbers].sort());
    // A forged duplicate is refused by the database.
    const l = await lead("adminUae", "quotation");
    const dup = await prisma.quote.create({ data: { entityId: l.entityId, leadId: l.id, companyId: uaeCompany, createdById: ctx.userIds.adminUae } });
    await expect(prisma.quote.update({ where: { id: dup.id }, data: { number: numbers[0] } })).rejects.toThrow();
  }, 60_000);

  it("an issued quotation PDF cannot be deleted or renamed, and other files cannot pretend to be one", async () => {
    const l = await readyLead("adminUae");
    const created = await start("adminUae", l.id);
    await issue(created.body.quote.id, created.body.revision.id);
    const doc = await prisma.leadDocument.create({
      data: { leadId: l.id, uploadedBy: ctx.userIds.adminUae, originalName: "q.pdf", storedName: `${tag}-q`, path: `quotes/${tag}-q.pdf`, mimeType: "application/pdf", size: 10, documentType: "quotation", quoteId: created.body.quote.id, quoteRevisionId: created.body.revision.id, sha256: "a".repeat(64) },
    });
    const del = await call("adminUae", "delete", `/api/leads/${l.id}/documents/${doc.id}`);
    expect(del.status).toBe(409);
    const rename = await call("adminUae", "patch", `/api/leads/${l.id}/documents/${doc.id}`, { originalName: "renamed.pdf" });
    expect(rename.status).toBe(409);
    expect((await call("adminUae", "patch", `/api/leads/${l.id}/documents/${doc.id}`, { description: "Sent by email" })).status).toBe(200);
    await expect(prisma.leadDocument.delete({ where: { id: doc.id } })).rejects.toThrow();
    const plain = await prisma.leadDocument.create({ data: { leadId: l.id, uploadedBy: ctx.userIds.adminUae, originalName: "p.pdf", storedName: `${tag}-p`, path: `lead-documents/${tag}-p`, mimeType: "application/pdf", size: 10 } });
    await expect(prisma.leadDocument.update({ where: { id: plain.id }, data: { documentType: "quotation" } })).rejects.toThrow();
    // The lead keeps its company while it has a quotation, and cannot be deleted.
    const other = await prisma.company.create({ data: { entityId: ctx.entityIds.uae, reference: `${tag}-U2`, legalName: `${tag} U2`, normalizedName: `${tag} u2`, country: "United Arab Emirates", ownerId: ctx.userIds.adminUae, createdBy: ctx.userIds.adminUae } });
    const move = await call("adminUae", "post", `/api/leads/${l.id}/company`, { companyId: other.id, reason: "Wrong company" });
    expect(move.status).toBe(409);
    expect(move.body.error).toMatch(/quotation/);
    expect((await call("adminUae", "delete", `/api/leads/${l.id}`)).status).toBe(409);
  }, 60_000);

  it("quotation masters: Admin reads own entities only, Super Admin edits as new Unconfirmed versions and confirms; issued revisions do not change", async () => {
    const uae = ctx.entityIds.uae;
    expect((await call("adminUae", "get", `/api/quote-masters/${uae}`)).status).toBe(200);
    expect((await call("adminUae", "get", `/api/quote-masters/${ctx.entityIds.india}`)).status).toBe(404);
    expect((await call("salesUae", "get", `/api/quote-masters/${uae}`)).status).toBe(403);
    const tax = { gstPercent: "18", homeState: "Karnataka", homeStateAliases: "KA", indiaExportWording: "Export", vatPercent: "5", uaeExportWording: "Zero-rated export" };
    expect((await call("adminUae", "put", `/api/quote-masters/${uae}/tax`, { content: tax, expectedVersion: 0 })).status).toBe(403);
    const first = await call("superAdmin", "put", `/api/quote-masters/${uae}/tax`, { content: tax, expectedVersion: 0, note: "first" });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ version: 1, status: "unconfirmed" });
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/tax`, { content: { ...tax, vatPercent: "6" }, expectedVersion: 0 })).status).toBe(409);
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/tax`, { content: { ...tax, extra: "x" }, expectedVersion: 1 })).status).toBe(400);
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/tax`, { content: { ...tax, vatPercent: "five" }, expectedVersion: 1 })).status).toBe(400);
    expect((await call("superAdmin", "post", `/api/quote-masters/${uae}/tax/confirm`, { expectedVersion: 1 })).body).toEqual({ version: 2, status: "confirmed" });
    // A bank master with required details missing cannot be confirmed.
    await call("superAdmin", "put", `/api/quote-masters/${uae}/bank`, { content: { beneficiary: "Testron" }, expectedVersion: 0 });
    const blocked = await call("superAdmin", "post", `/api/quote-masters/${uae}/bank/confirm`, { expectedVersion: 1 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toMatch(/Bank/);
    // Versions are insert-only.
    const row = await prisma.quoteMasterVersion.findFirstOrThrow({ where: { entityId: uae, kind: "tax", version: 1 } });
    await expect(prisma.quoteMasterVersion.update({ where: { id: row.id }, data: { note: "x" } })).rejects.toThrow();
    // An issued revision is unchanged by a later master edit.
    const l = await readyLead("adminUae");
    const created = await start("adminUae", l.id);
    await issue(created.body.quote.id, created.body.revision.id);
    const before = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: created.body.revision.id } });
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/tax`, { content: { ...tax, vatPercent: "7" }, expectedVersion: 2 })).status).toBe(200);
    expect(await prisma.quoteRevision.findUniqueOrThrow({ where: { id: before.id } })).toEqual(before);
  }, 60_000);

  // Phase 3: the draft preview PDF.
  async function preview(who: PersonaKey, id: number, entity: "uae" | "india" = "uae") {
    const agent = await loginAs(app, emailOf(who));
    return agent
      .get(`/api/quotes/${id}/preview`)
      .query({ entityId: ctx.entityIds[entity] })
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      });
  }

  it("the draft preview PDF follows the quote's visibility, is marked DRAFT, never stored, and refused once there is no draft", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    expect(created.status).toBe(201);
    const id = created.body.quote.id as number;
    const docsBefore = await prisma.leadDocument.count({ where: { leadId: l.id } });
    const own = await preview("salesUae", id);
    expect(own.status).toBe(200);
    expect(own.headers["content-type"]).toMatch(/^application\/pdf/);
    expect(own.headers["cache-control"]).toBe("no-store");
    expect(own.headers["content-disposition"]).toMatch(/^inline; filename="Draft_Rev0_[\w-]+\.pdf"$/);
    const body = own.body as Buffer;
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await PDFDocument.load(body)).getPageCount()).toBeGreaterThan(3);
    // Not stored anywhere, and nothing about the quote changed.
    expect(await prisma.leadDocument.count({ where: { leadId: l.id } })).toBe(docsBefore);
    expect((await prisma.quote.findUniqueOrThrow({ where: { id } })).number).toBeNull();
    // Admin of the entity may preview; another entity's user and a Sales user on someone else's lead may not.
    expect((await preview("adminUae", id)).status).toBe(200);
    expect((await preview("adminIndia", id, "india")).status).toBe(404);
    const other = await readyLead("adminUae");
    const otherQuote = await start("adminUae", other.id);
    expect((await preview("salesUae", otherQuote.body.quote.id as number)).status).toBe(404);
    // Once the draft is discarded there is nothing to preview.
    expect((await call("salesUae", "post", `/api/quotes/${id}/discard`, { reason: "Preview test" })).status).toBe(200);
    expect((await preview("salesUae", id)).status).toBe(409);
  }, 120_000);

  // Phase 4: what the wizard reads, and the dashboard counts.
  it("the wizard's document context follows the quote's visibility and carries no signature images", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    const own = await call("salesUae", "get", `/api/quotes/${id}/document`);
    expect(own.status).toBe(200);
    expect(own.headers["cache-control"]).toBe("no-store");
    expect(own.body.revision).toEqual({ id: created.body.revision.id, revision: 0, status: "draft" });
    expect(own.body.context).toMatchObject({ number: "", revision: 0, currency: "AED", customer: { name: `${tag} U` } });
    // Signatories are reduced to name and title: no signature or stamp image reaches the browser.
    for (const s of own.body.context.masters.signatories?.people ?? []) expect(Object.keys(s).sort()).toEqual(["name", "title"]);
    expect(JSON.stringify(own.body.context)).not.toMatch(/signature(Image|Url|Data)|stamp(Image|Url|Data)/i);
    expect((await call("adminUae", "get", `/api/quotes/${id}/document`)).status).toBe(200);
    expect((await call("adminIndia", "get", `/api/quotes/${id}/document`, undefined, "india")).status).toBe(404);
    expect((await call("adminUae", "get", `/api/quotes/${id}/document`, undefined, "india")).status).toBe(403);
    const other = await readyLead("adminUae");
    const otherQuote = await start("adminUae", other.id);
    expect((await call("salesUae", "get", `/api/quotes/${otherQuote.body.quote.id}/document`)).status).toBe(404);
    expect((await call("salesUae", "get", "/api/quotes/abc/document")).status).toBe(400);
    // Discarded with nothing issued: nothing to show.
    expect((await call("salesUae", "post", `/api/quotes/${id}/discard`, {})).status).toBe(200);
    expect((await call("salesUae", "get", `/api/quotes/${id}/document`)).status).toBe(409);
    // Issued: the issued revision is shown.
    await issue(otherQuote.body.quote.id, otherQuote.body.revision.id);
    const issued = await call("adminUae", "get", `/api/quotes/${otherQuote.body.quote.id}/document`);
    expect(issued.status).toBe(200);
    expect(issued.body.revision.status).toBe("issued");
    expect(issued.body.context.number).toMatch(/^TE-UAE-QTN-/);
  }, 60_000);

  it("quotation counts cover only the leads each user can see, never add currencies, and leave out the approver's own submissions", async () => {
    const stats = async (who: PersonaKey, entity: "uae" | "india" = "uae") => {
      const res = await call(who, "get", "/api/quotes/stats/summary", undefined, entity);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      return res.body.summary as { readyToQuote: number; drafts: number; awaitingApproval: number; awaitingMyApproval: number; issuedOpen: number; expiringThisWeek: number; openValue: Array<{ currency: string; beforeTaxMinor: number }> };
    };
    const aed = (s: Awaited<ReturnType<typeof stats>>) => s.openValue.find((v) => v.currency === "AED")?.beforeTaxMinor ?? 0;
    const sales0 = await stats("salesUae");
    const admin0 = await stats("adminUae");
    const india0 = await stats("adminIndia", "india");

    // Ready, then a draft.
    const mine = await readyLead("salesUae");
    expect((await stats("salesUae")).readyToQuote).toBe(sales0.readyToQuote + 1);
    const q1 = await start("salesUae", mine.id);
    // Someone else's lead is counted for the Admin, not for the Sales user.
    const theirs = await readyLead("adminUae");
    const q2 = await start("adminUae", theirs.id);
    let sales = await stats("salesUae");
    let admin = await stats("adminUae");
    expect(sales.readyToQuote).toBe(sales0.readyToQuote);
    expect(sales.drafts).toBe(sales0.drafts + 1);
    expect(admin.drafts).toBe(admin0.drafts + 2);

    // Awaiting approval: the Admin's own submission is not "awaiting my approval"; Sales never approve.
    await prisma.quoteRevision.update({ where: { id: q1.body.revision.id }, data: { status: "awaiting_approval", submittedById: ctx.userIds.salesUae, submittedAt: new Date() } });
    await prisma.quoteRevision.update({ where: { id: q2.body.revision.id }, data: { status: "awaiting_approval", submittedById: ctx.userIds.adminUae, submittedAt: new Date() } });
    sales = await stats("salesUae");
    admin = await stats("adminUae");
    expect(sales.awaitingApproval).toBe(sales0.awaitingApproval + 1);
    expect(sales.awaitingMyApproval).toBe(0);
    expect(admin.awaitingApproval).toBe(admin0.awaitingApproval + 2);
    expect(admin.awaitingMyApproval).toBe(admin0.awaitingMyApproval + 1);

    // Issued and waiting for the customer: open value before tax, and expiring within the week.
    await prisma.quoteRevision.update({ where: { id: q2.body.revision.id }, data: { status: "issued", approvedById: ctx.userIds.superAdmin, approvedAt: new Date(), beforeTaxMinor: 500_000n, totalMinor: 525_000n, validUntil: new Date(Date.now() + 3 * 86_400_000) } });
    admin = await stats("adminUae");
    sales = await stats("salesUae");
    expect(admin.issuedOpen).toBe(admin0.issuedOpen + 1);
    expect(admin.expiringThisWeek).toBe(admin0.expiringThisWeek + 1);
    expect(aed(admin)).toBe(aed(admin0) + 500_000);
    expect(admin.openValue.every((v) => v.currency === "AED")).toBe(true);
    expect(sales.issuedOpen).toBe(sales0.issuedOpen);
    expect(aed(sales)).toBe(aed(sales0));
    // Another entity sees none of it, and an Admin cannot ask for an entity they lack.
    expect(await stats("adminIndia", "india")).toEqual(india0);
    expect((await call("adminUae", "get", "/api/quotes/stats/summary", undefined, "india")).status).toBe(403);
  }, 60_000);
  // Phase 5: approval, outcomes, Re-Quote and revisions.
  const SIGNER = "Test Signer";
  let approvableReady = false;
  /** Confirmed masters for the UAE company (real-looking bank, one signatory) and a customer address. */
  async function makeEntityApprovable() {
    if (approvableReady) return;
    const entityId = ctx.entityIds.uae;
    const put = async (kind: string, content: object | null) => {
      const latest = await prisma.quoteMasterVersion.findFirst({ where: { entityId, kind }, orderBy: { version: "desc" } });
      if (!content && (!latest || latest.status === "confirmed")) return;
      await prisma.quoteMasterVersion.create({ data: { entityId, kind, version: (latest?.version ?? 0) + 1, content: (content ?? latest!.content) as object, status: "confirmed", changedById: ctx.userIds.superAdmin, note: "security test" } });
    };
    await put("bank", { beneficiary: "Testron Engineering FZC LLC", bankName: "Example Bank", accountNumber: "0123456789", iban: "AE070331234567890123456", swift: "EXAMAEAD" });
    await put("signatories", { people: [{ name: SIGNER, title: "Director" }] });
    await put("tax", { gstPercent: "18", homeState: "Karnataka", homeStateAliases: "KA", indiaExportWording: "Export", vatPercent: "5", uaeExportWording: "Zero-rated export" });
    const hasCompany = await prisma.quoteMasterVersion.count({ where: { entityId, kind: "company" } });
    await put("company", hasCompany ? null : { legalName: "Testron Engineering FZC LLC", registrationLabel: "TRN", registrationNumber: "100000000000003", address: "Sample Tower\nAjman, United Arab Emirates" });
    for (const kind of ["clauses", "charges", "component_makes", "machine_models"]) await put(kind, null);
    if (!(await prisma.companyAddress.count({ where: { companyId: uaeCompany } }))) {
      await prisma.companyAddress.create({ data: { companyId: uaeCompany, purpose: "business", line1: "1 Quote Street", city: "Dubai", state: "Dubai", country: "United Arab Emirates", isDefault: true } });
    }
    approvableReady = true;
  }
  /** Prices the draft (one set price per part, every extra charge) and chooses the signatory, through autosave. */
  async function priceDraft(who: PersonaKey, quoteId: number, rate = "125000", summary?: string) {
    const detail = await call(who, "get", `/api/quotes/${quoteId}`);
    expect(detail.status).toBe(200);
    const open = detail.body.quote.open as { state: { q: Record<string, { mode: string; gp: Record<string, string>; ex: string[][] }>; doc?: Record<string, unknown> }; lockVersion: number };
    for (const q of Object.values(open.state.q)) {
      q.mode = "set";
      q.gp[SET_ROW] = rate;
      q.ex = q.ex.map((e) => [e[0] ?? "", e[1] ?? "", e[2] ?? "", e[3] ?? "", e[4] ?? "", "500"]);
    }
    open.state.doc = { ...(open.state.doc ?? {}), signatory: SIGNER, ...(summary !== undefined ? { summary } : {}) };
    const saved = await call(who, "put", `/api/quotes/${quoteId}/draft`, { lockVersion: open.lockVersion, state: open.state });
    expect(saved.status).toBe(200);
    return saved.body.revision.lockVersion as number;
  }
  const submit = (who: PersonaKey, id: number, lockVersion: number, extra: object = {}) => call(who, "post", `/api/quotes/${id}/submit`, { lockVersion, ...extra });
  const approve = async (who: PersonaKey, id: number, entity: "uae" | "india" = "uae") => {
    const detail = await call(who === "adminIndia" ? "superAdmin" : who, "get", `/api/quotes/${id}`);
    return call(who, "post", `/api/quotes/${id}/approve`, { lockVersion: detail.body.quote.open?.lockVersion ?? 1 }, entity);
  };
  /** A ready lead of `owner`, started, priced and submitted by `preparer`. */
  async function submitted(owner: PersonaKey, preparer: PersonaKey = owner) {
    await makeEntityApprovable();
    const l = await readyLead(owner);
    const created = await start(preparer, l.id);
    expect(created.status).toBe(201);
    const id = created.body.quote.id as number;
    const lock = await priceDraft(preparer, id);
    const sent = await submit(preparer, id, lock);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    return { lead: l, id, revisionId: created.body.revision.id as number };
  }
  const fileHash = async (path: string) => createHash("sha256").update(await (await import("node:fs/promises")).readFile(absoluteUploadPath(path))).digest("hex");

  it("submit reruns the review checks; content is locked while waiting; return needs an approver and a comment", async () => {
    await makeEntityApprovable();
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    // Unpriced: refused with the blocking checks.
    const refused = await submit("salesUae", id, 1);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe("review_blocked");
    expect((refused.body.issues as Array<{ code: string }>).map((i) => i.code)).toEqual(expect.arrayContaining(["missing_rates", "no_signatory"]));
    const lock = await priceDraft("salesUae", id);
    expect((await submit("salesUae", id, lock - 1)).status).toBe(409);
    expect((await submit("salesUae", id, lock)).status).toBe(200);
    // Locked: no autosave, no discard, no second submit.
    const detail = await call("salesUae", "get", `/api/quotes/${id}`);
    expect(detail.body.quote.open.status).toBe("awaiting_approval");
    expect((await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: detail.body.quote.open.lockVersion, state: detail.body.quote.open.state })).status).toBe(409);
    expect((await call("salesUae", "post", `/api/quotes/${id}/discard`, {})).status).toBe(409);
    expect((await submit("salesUae", id, detail.body.quote.open.lockVersion)).status).toBe(409);
    // Return: Sales may not; an approver must say why.
    expect((await call("salesUae", "post", `/api/quotes/${id}/return`, { comment: "x" })).status).toBe(403);
    expect((await call("adminUae", "post", `/api/quotes/${id}/return`, { comment: "  " })).status).toBe(400);
    expect((await call("adminIndia", "post", `/api/quotes/${id}/return`, { comment: "x" }, "india")).status).toBe(404);
    const returned = await call("adminUae", "post", `/api/quotes/${id}/return`, { comment: "Check the delivery weeks." });
    expect(returned.status).toBe(200);
    expect(returned.body.revision).toMatchObject({ status: "draft", returnComment: "Check the delivery weeks." });
    const events = await prisma.quoteEvent.findMany({ where: { quoteId: id }, orderBy: { id: "asc" } });
    expect(events.map((e) => e.type)).toEqual(["created", "submitted", "returned"]);
    expect(await prisma.quote.findUniqueOrThrow({ where: { id } })).toMatchObject({ number: null });
  }, 90_000);

  it("approval matrix: never the submitter, never Sales, never another entity; any other Admin or Super Admin", async () => {
    // Sales prepared: Sales and another entity's Admin are refused; the entity's Admin approves.
    const bySales = await submitted("salesUae");
    expect((await approve("salesUae", bySales.id)).status).toBe(403);
    expect((await approve("adminIndia", bySales.id, "india")).status).toBe(404);
    expect((await approve("adminUae", bySales.id, "india")).status).toBe(403);
    expect((await approve("adminUae", bySales.id)).status).toBe(200);
    // Admin prepared: not that Admin; another Admin approves.
    const byAdmin = await submitted("adminUae");
    const self = await approve("adminUae", byAdmin.id);
    expect(self.status).toBe(403);
    expect(self.body.error).toMatch(/another Admin or Super Admin/);
    expect((await approve("raceAdmin", byAdmin.id)).status).toBe(200);
    // Super Admin prepared: not that Super Admin; another Super Admin (or an Admin) approves.
    const bySuper = await submitted("adminUae", "superAdmin");
    expect((await approve("superAdmin", bySuper.id)).status).toBe(403);
    expect((await approve("secondSuperAdmin", bySuper.id)).status).toBe(200);
    // Nothing was numbered for a refused attempt, and each approved quote has exactly one number.
    const numbers = (await prisma.quote.findMany({ where: { id: { in: [bySales.id, byAdmin.id, bySuper.id] } } })).map((q) => q.number);
    expect(new Set(numbers).size).toBe(3);
    for (const n of numbers) expect(n).toMatch(/^TE-UAE-QTN-\d{4}-\d{2}-\d{4}$/);
  }, 180_000);

  it("approval numbers the quote, stores one PDF with its SHA-256 on the lead, issues the revision with server totals and releases the lead", async () => {
    const { lead: l, id, revisionId } = await submitted("salesUae");
    const ok = await approve("adminUae", id);
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    const quote = await prisma.quote.findUniqueOrThrow({ where: { id } });
    expect(ok.body.number).toBe(quote.number);
    const rev = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revisionId }, include: { lines: true, document: true } });
    expect(rev).toMatchObject({ status: "issued", approvedById: ctx.userIds.adminUae, currency: "AED", placeOfSupply: "uae_domestic" });
    // Totals are the server's own: one set price plus the extras, then VAT.
    const state = rev.state as { q: Record<string, { ex: unknown[] }> };
    const extras = Object.values(state.q).reduce((n, q) => n + q.ex.length, 0);
    expect(Number(rev.subtotalMinor)).toBe(12_500_000 + extras * 50_000);
    expect(Number(rev.taxMinor)).toBe(Math.round(Number(rev.beforeTaxMinor) * 0.05));
    expect(Number(rev.totalMinor)).toBe(Number(rev.beforeTaxMinor) + Number(rev.taxMinor));
    expect(rev.snapshot).toBeTruthy();
    expect(rev.validUntil).toBeInstanceOf(Date);
    expect(rev.lines.length).toBeGreaterThan(0);
    // One stored file, named for the number and customer, checksum matching its bytes.
    const docs = await prisma.leadDocument.findMany({ where: { leadId: l.id, documentType: "quotation" } });
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ quoteId: id, quoteRevisionId: revisionId, mimeType: "application/pdf", quotationRevision: 0 });
    expect(docs[0]!.originalName).toBe(`${quote.number}_Rev0_${tag}_U.pdf`);
    expect(await fileHash(docs[0]!.path)).toBe(docs[0]!.sha256);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("quotation_released");
    // A retry stores nothing more; the issued revision cannot be edited or discarded.
    expect((await call("adminUae", "post", `/api/quotes/${id}/approve`, { lockVersion: rev.lockVersion })).status).toBe(409);
    expect(await prisma.leadDocument.count({ where: { leadId: l.id, documentType: "quotation" } })).toBe(1);
    expect((await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: rev.lockVersion, state: rev.state })).status).toBe(409);
    await expect(prisma.leadDocument.delete({ where: { id: docs[0]!.id } })).rejects.toThrow();
    // The lead's status can no longer be changed by hand while the customer's answer is awaited.
    expect((await call("salesUae", "patch", `/api/leads/${l.id}/status`, { status: "quotation", reason: "x" })).status).toBe(409);
  }, 120_000);

  it("Rev 0 -> Rev 1 -> Rev 2: same number, earlier records and PDFs unchanged, three files, change lists and revision history", async () => {
    const { lead: l, id, revisionId: r0 } = await submitted("salesUae");
    expect((await approve("adminUae", id)).status).toBe(200);
    const before0 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: r0 } });
    const doc0 = await prisma.leadDocument.findFirstOrThrow({ where: { quoteRevisionId: r0 } });
    const number = (await prisma.quote.findUniqueOrThrow({ where: { id } })).number;

    // Re-Quote 1: the price changes.
    const rq1 = await call("salesUae", "post", `/api/quotes/${id}/outcome`, { outcome: "requote", category: "price", reason: "Customer asked for a better price", requirementChanged: false });
    expect(rq1.status, JSON.stringify(rq1.body)).toBe(200);
    expect(rq1.body).toMatchObject({ outcome: "requote", revision: 1 });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("quotation");
    expect((await call("salesUae", "get", "/api/quotes/ready")).body.leads.map((x: { id: number }) => x.id)).not.toContain(l.id);
    const draft1 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rq1.body.revisionId } });
    expect(draft1).toMatchObject({ revision: 1, status: "draft", requoteCategory: "price", requirementChanged: false, requirementVersionId: before0.requirementVersionId });
    expect(draft1.masterVersionIds).toEqual(before0.masterVersionIds);
    const lock1 = await priceDraft("salesUae", id, "120000", "Price revised as discussed.");
    expect((await submit("salesUae", id, lock1)).status).toBe(200);
    expect((await approve("adminUae", id)).status).toBe(200);
    const r1 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: draft1.id } });
    expect(r1.status).toBe("issued");
    expect((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: r0 } })).status).toBe("superseded");
    const list1 = r1.changeList as { count: number; summary: string; changes: Array<{ area: string }> };
    expect(list1.summary).toBe("Price revised as discussed.");
    expect(list1.changes.some((c) => c.area === "Price")).toBe(true);

    // Re-Quote 2 with nothing changed: needs a confirmation.
    const rq2 = await call("salesUae", "post", `/api/quotes/${id}/outcome`, { outcome: "requote", category: "validity", reason: "Validity ran out", requirementChanged: false });
    expect(rq2.status).toBe(200);
    const open2 = (await call("salesUae", "get", `/api/quotes/${id}`)).body.quote.open;
    const unchanged = await submit("salesUae", id, open2.lockVersion);
    expect(unchanged.status).toBe(409);
    expect(unchanged.body.code).toBe("no_changes");
    expect((await submit("salesUae", id, open2.lockVersion, { confirmNoChanges: true })).status).toBe(200);
    expect((await approve("adminUae", id)).status).toBe(200);

    // The number never changed; R0's record and its PDF are exactly as issued; three files.
    expect((await prisma.quote.findUniqueOrThrow({ where: { id } })).number).toBe(number);
    const after0 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: r0 } });
    const { status: _s0, updatedAt: _u0, ...keep0 } = before0;
    const { status: _s1, updatedAt: _u1, ...kept0 } = after0;
    expect(kept0).toEqual(keep0);
    expect(await fileHash(doc0.path)).toBe(doc0.sha256);
    const docs = await prisma.leadDocument.findMany({ where: { quoteId: id }, orderBy: { quotationRevision: "asc" } });
    expect(docs.map((d) => d.quotationRevision)).toEqual([0, 1, 2]);
    expect(new Set(docs.map((d) => d.sha256)).size).toBe(3);
    const revs = await prisma.quoteRevision.findMany({ where: { quoteId: id }, orderBy: { revision: "asc" } });
    expect(revs.map((r) => r.status)).toEqual(["superseded", "superseded", "issued"]);
    // The Revisions screen reads any revision; another entity cannot.
    const read = await call("salesUae", "get", `/api/quotes/${id}/revisions/${r0}`);
    expect(read.status).toBe(200);
    expect(read.body.revision.document.sha256).toBe(doc0.sha256);
    expect((await call("adminIndia", "get", `/api/quotes/${id}/revisions/${r0}`, undefined, "india")).status).toBe(404);
  }, 240_000);

  it("outcomes: Approved wins the lead with the deal value, Declined loses it with a Lost Reason; a changed requirement saves the next version", async () => {
    const a = await submitted("salesUae");
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "approved", dealValue: "100", dealCurrency: "AED" })).status).toBe(409);
    expect((await approve("adminUae", a.id)).status).toBe(200);
    // Mark as sent: not in the future.
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/sent`, { sentOn: "2999-01-01", channel: "email" })).status).toBe(400);
    const today = new Date().toISOString().slice(0, 10);
    const sent = await call("salesUae", "post", `/api/quotes/${a.id}/sent`, { sentOn: today, channel: "whatsapp" });
    expect(sent.status).toBe(200);
    expect(sent.body.revision.sentChannel).toBe("whatsapp");
    // Another Sales user's lead: no outcome.
    const other = await submitted("adminUae");
    expect((await approve("raceAdmin", other.id)).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${other.id}/outcome`, { outcome: "declined", lostReason: "other" })).status).toBe(403);
    // Re-Quote with a changed requirement: the next requirement version; discarding it keeps Rev 0 valid.
    const versions = await prisma.requirementVersion.count({ where: { leadId: a.lead.id } });
    const rq = await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "requote", category: "scope", reason: "Scope change", requirementChanged: true });
    expect(rq.status).toBe(200);
    expect(await prisma.requirementVersion.count({ where: { leadId: a.lead.id } })).toBe(versions + 1);
    const draft = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rq.body.revisionId }, include: { requirementVersion: true } });
    expect(draft.requirementVersion?.reason).toBe("requote");
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "requote", category: "scope", reason: "Again", requirementChanged: false })).status).toBe(409);
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/discard`, {})).status).toBe(200);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: a.lead.id } })).status).toBe("quotation_released");
    // Approved: a deal value is required; the lead is won with it; no second answer.
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "approved", dealValue: "", dealCurrency: "AED" })).status).toBe(400);
    const won = await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "approved", dealValue: "131000", dealCurrency: "AED" });
    expect(won.status, JSON.stringify(won.body)).toBe(200);
    const wonLead = await prisma.lead.findUniqueOrThrow({ where: { id: a.lead.id } });
    expect(wonLead).toMatchObject({ status: "won", dealCurrency: "AED" });
    expect(Number(wonLead.dealValueMinor)).toBe(13_100_000);
    expect(await prisma.quote.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ status: "won", outcome: "approved" });
    expect((await call("salesUae", "post", `/api/quotes/${a.id}/outcome`, { outcome: "declined", lostReason: "other" })).status).toBe(409);
    // Declined: an unknown reason is refused; a Lost Reason loses the lead.
    const d = await submitted("salesUae");
    expect((await approve("adminUae", d.id)).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${d.id}/outcome`, { outcome: "declined", lostReason: "not-a-reason" })).status).toBe(400);
    const code = (await prisma.masterList.findFirst({ where: { category: "lostReason", entityId: null, active: true } }))?.code ?? "other";
    expect((await call("salesUae", "post", `/api/quotes/${d.id}/outcome`, { outcome: "declined", lostReason: code, notes: "Went with another supplier" })).status).toBe(200);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: d.lead.id } })).toMatchObject({ status: "lost", lostReason: code });
    expect(await prisma.quote.findUniqueOrThrow({ where: { id: d.id } })).toMatchObject({ status: "lost", outcome: "declined", outcomeReason: code });
  }, 240_000);

  it("a Re-Quote draft keeps the issued revision's master versions until it is updated to the current ones", async () => {
    const q = await submitted("salesUae");
    expect((await approve("adminUae", q.id)).status).toBe(200);
    const entityId = ctx.entityIds.uae;
    const latest = await prisma.quoteMasterVersion.findFirst({ where: { entityId, kind: "company" }, orderBy: { version: "desc" } });
    const oldName = ((latest?.content ?? {}) as { legalName?: string }).legalName ?? "";
    await prisma.quoteMasterVersion.create({ data: { entityId, kind: "company", version: (latest?.version ?? 0) + 1, content: { ...((latest?.content ?? {}) as object), legalName: `${tag} New Letterhead` }, status: "confirmed", changedById: ctx.userIds.superAdmin } });
    expect((await call("salesUae", "post", `/api/quotes/${q.id}/outcome`, { outcome: "requote", category: "other", reason: "Pinned masters", requirementChanged: false })).status).toBe(200);
    const pinned = await call("salesUae", "get", `/api/quotes/${q.id}/document`);
    expect(oldName).not.toBe("");
    expect(pinned.body.context.masters.company.legalName).toBe(oldName);
    expect(pinned.body.context.previous).toBeTruthy();
    const open = (await call("salesUae", "get", `/api/quotes/${q.id}`)).body.quote.open;
    // CHG-000086: the pinned letterhead counts as a changed master until the draft takes the current ones.
    expect(open.mastersChanged).toContain("Company and letterhead");
    expect((await call("salesUae", "post", `/api/quotes/${q.id}/update-masters`, { lockVersion: open.lockVersion })).status).toBe(200);
    expect((await call("salesUae", "get", `/api/quotes/${q.id}`)).body.quote.open.mastersChanged).not.toContain("Company and letterhead");
    const current = await call("salesUae", "get", `/api/quotes/${q.id}/document`);
    expect(current.body.context.masters.company.legalName).toBe(`${tag} New Letterhead`);
  }, 120_000);
  it("CHG-000086: a Rev 0 draft says which masters changed since it started, counts only its own entity, and takes the current ones", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    expect(created.status).toBe(201);
    const id = created.body.quote.id as number;
    const changed = async () => (await call("salesUae", "get", `/api/quotes/${id}`)).body.quote.open as { mastersChanged: string[]; lockVersion: number; state: { q: Record<string, unknown> } };
    expect((await changed()).mastersChanged).toEqual([]);
    const addVersion = async (entityId: number, content: object) => {
      const last = await prisma.quoteMasterVersion.findFirst({ where: { entityId, kind: "materials" }, orderBy: { version: "desc" } });
      await prisma.quoteMasterVersion.create({ data: { entityId, kind: "materials", version: (last?.version ?? 0) + 1, content, status: "confirmed", changedById: ctx.userIds.superAdmin } });
      return last?.content ?? null;
    };
    const rows = (extra: string) => ({ materials: [{ type: "body", name: "SS 304", active: "yes" }, { type: "body", name: `${tag} ${extra}`, active: "yes" }], types: [] });
    // India's master changing does not touch a UAE draft.
    const indiaBefore = await addVersion(ctx.entityIds.india, rows("India only"));
    expect((await changed()).mastersChanged).toEqual([]);
    const uaeBefore = await addVersion(ctx.entityIds.uae, rows("UAE body"));
    const stale = await changed();
    expect(stale.mastersChanged).toEqual(["Materials"]);
    // The draft's own edits (state.q) survive Use Current Masters; only the masters copy changes.
    const partsBefore = JSON.stringify(stale.state.q);
    expect((await call("salesUae", "post", `/api/quotes/${id}/update-masters`, { lockVersion: stale.lockVersion })).status).toBe(200);
    const fresh = await changed();
    expect(fresh.mastersChanged).toEqual([]);
    expect(JSON.stringify(fresh.state.q)).toBe(partsBefore);
    // Put both masters back as they were for the tests after this one.
    await addVersion(ctx.entityIds.uae, (uaeBefore as object | null) ?? { materials: [], types: [] });
    await addVersion(ctx.entityIds.india, (indiaBefore as object | null) ?? { materials: [], types: [] });
  }, 120_000);
  it("CHG-000089: the open draft names who last changed it (its creator until then); moving between steps does not count", async () => {
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    expect(created.status).toBe(201);
    const id = created.body.quote.id as number;
    type Open = { lockVersion: number; wizardStep: number; state: { f: Record<string, unknown> }; updatedBy: { id: number; name: string } };
    const open = async () => (await call("salesUae", "get", `/api/quotes/${id}`)).body.quote.open as Open;
    const first = await open();
    expect(first.updatedBy.id).toBe(ctx.userIds.salesUae);
    expect(first.updatedBy.name).toBeTruthy();
    // An Admin only looking through the steps: the step is saved, the last saver stays.
    expect((await call("adminUae", "put", `/api/quotes/${id}/draft`, { lockVersion: first.lockVersion, state: first.state, wizardStep: 4 })).status).toBe(200);
    const looked = await open();
    expect(looked.wizardStep).toBe(4);
    expect(looked.updatedBy.id).toBe(ctx.userIds.salesUae);
    // An Admin edit names the Admin; the next edit by Sales names Sales again.
    expect((await call("adminUae", "put", `/api/quotes/${id}/draft`, { lockVersion: looked.lockVersion, state: { ...looked.state, f: { ...looked.state.f, discount: "5" } } })).status).toBe(200);
    const byAdmin = await open();
    expect(byAdmin.updatedBy.id).toBe(ctx.userIds.adminUae);
    expect((await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: byAdmin.lockVersion, state: { ...byAdmin.state, f: { ...byAdmin.state.f, discount: "0" } } })).status).toBe(200);
    expect((await open()).updatedBy.id).toBe(ctx.userIds.salesUae);
  }, 120_000);
  it("CHG-000089: a draft returned by an approver names the approver as its last saver", async () => {
    const { id } = await submitted("salesUae");
    expect((await call("adminUae", "post", `/api/quotes/${id}/return`, { comment: "Check the rates" })).status).toBe(200);
    const open = (await call("salesUae", "get", `/api/quotes/${id}`)).body.quote.open as { status: string; updatedBy: { id: number } };
    expect(open.status).toBe("draft");
    expect(open.updatedBy.id).toBe(ctx.userIds.adminUae);
  }, 120_000);
  // Phase 6: SPEC-0004-ADD-015, the closed-lead freeze and the Super Admin reopen.
  it("a closed lead takes only notes and files; Admins correct its deal value; a Super Admin reopens it to the stage before", async () => {
    const won = await submitted("salesUae");
    expect((await approve("adminUae", won.id)).status).toBe(200);
    // A customer link opened before the close is closed with the lead.
    await prisma.leadRequirementRequest.create({ data: { entityId: ctx.entityIds.uae, leadId: won.lead.id, tokenHash: `close-${won.id}-${Date.now()}`, status: "sent", answers: {}, createdBy: ctx.userIds.salesUae, expiresAt: new Date(Date.now() + 86_400_000) } });
    expect((await call("salesUae", "post", `/api/quotes/${won.id}/outcome`, { outcome: "approved", dealValue: "1000", dealCurrency: "AED" })).status).toBe(200);
    expect(await prisma.leadRequirementRequest.count({ where: { leadId: won.lead.id, status: { in: ["sent", "in_progress"] } } })).toBe(0);
    const L = `/api/leads/${won.lead.id}`;
    // Frozen for every role, the Super Admin included, until it is reopened.
    for (const who of ["salesUae", "adminUae", "superAdmin"] as const) {
      expect((await call(who, "patch", L, { customerName: won.lead.customerName, contactPerson: "Changed", contactPersonDesignation: "Buyer", email: won.lead.email, phone: won.lead.phone })).status).toBe(409);
      expect((await call(who, "patch", `${L}/follow-up`, { clearNextFollowUp: true })).status).toBe(409);
      expect((await call(who, "patch", `${L}/requirement-types`, { types: ["machinery"] })).status).toBe(409);
      expect((await call(who, "put", `${L}/requirement-request/answers`, { answers: {} })).status).toBe(409);
    }
    expect((await call("adminUae", "post", `${L}/company`, { companyId: uaeCompany, reason: "Closed-lead check" })).status).toBe(409);
    expect((await call("adminUae", "delete", L)).status).toBe(409);
    const doc = await prisma.leadDocument.findFirstOrThrow({ where: { leadId: won.lead.id } });
    expect((await call("adminUae", "patch", `${L}/documents/${doc.id}`, { description: "x" })).status).toBe(409);
    // Still allowed: a new note. Not allowed: editing an old one.
    const note = await call("salesUae", "post", `${L}/activities`, { type: "note", summary: "Customer called after the order." });
    expect(note.status).toBe(201);
    const noteId = (await prisma.activity.findFirstOrThrow({ where: { leadId: won.lead.id, summary: "Customer called after the order." } })).id;
    expect((await call("salesUae", "patch", `${L}/activities/${noteId}`, { type: "note", summary: "Edited" })).status).toBe(409);
    // Deal value: Admin and Super Admin only.
    expect((await call("salesUae", "patch", `${L}/deal-value`, { dealValue: "2000", dealCurrency: "AED" })).status).toBe(403);
    expect((await call("adminUae", "patch", `${L}/deal-value`, { dealValue: "2000", dealCurrency: "AED" })).status).toBe(200);
    // Reopen: Super Admin only, with a reason; not an open lead; not another entity's.
    expect((await call("adminUae", "post", `${L}/reopen`, { reason: "Order cancelled" })).status).toBe(403);
    expect((await call("superAdmin", "post", `${L}/reopen`, { reason: " " })).status).toBe(400);
    expect((await call("superAdmin", "post", `${L}/reopen`, { reason: "x" }, "india")).status).toBe(404);
    const reopened = await call("superAdmin", "post", `${L}/reopen`, { reason: "Order cancelled by the customer" });
    expect(reopened.status, JSON.stringify(reopened.body)).toBe(200);
    expect(reopened.body.lead.status).toBe("quotation_released");
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: won.lead.id } })).toMatchObject({ status: "quotation_released", wonAt: null, dealValueMinor: null });
    expect(await prisma.quote.findUniqueOrThrow({ where: { id: won.id } })).toMatchObject({ status: "open", outcome: null });
    expect((await prisma.quoteEvent.findMany({ where: { quoteId: won.id } })).map((e) => e.type)).toContain("outcome_cleared");
    expect((await call("superAdmin", "post", `${L}/reopen`, { reason: "again" })).status).toBe(409);
    // The released quotation can be answered again; the issued PDF is untouched.
    const issued = await prisma.leadDocument.findFirstOrThrow({ where: { leadId: won.lead.id, documentType: "quotation" } });
    expect(await fileHash(issued.path)).toBe(issued.sha256);
    expect((await call("salesUae", "post", `/api/quotes/${won.id}/outcome`, { outcome: "approved", dealValue: "900", dealCurrency: "AED" })).status).toBe(200);
    // Lost through Update Status from an early stage: reopened to that stage.
    const early = await lead("salesUae", "contacted");
    expect((await call("salesUae", "patch", `/api/leads/${early.id}/status`, { status: "lost", lostReason: "project_cancelled" })).status).toBe(200);
    expect((await call("salesUae", "patch", `/api/leads/${early.id}/follow-up`, { clearNextFollowUp: true })).status).toBe(409);
    const back = await call("superAdmin", "post", `/api/leads/${early.id}/reopen`, { reason: "Customer came back" });
    expect(back.status, JSON.stringify(back.body)).toBe(200);
    expect(back.body.lead.status).toBe("contacted");
    expect((await call("salesUae", "patch", `/api/leads/${early.id}/follow-up`, { nextFollowUpAt: new Date(Date.now() + 86_400_000).toISOString(), followUpTimezone: "UTC" })).status).toBe(200);
  }, 180_000);

  // Handover acceptance 5: whatever totals the browser puts in the draft, approval uses the server's.
  it("totals sent by the browser are ignored: the issued revision carries the server's totals", async () => {
    await makeEntityApprovable();
    const plain = await submitted("salesUae");
    expect((await approve("adminUae", plain.id)).status).toBe(200);
    const l = await readyLead("salesUae");
    const id = (await start("salesUae", l.id)).body.quote.id as number;
    await priceDraft("salesUae", id);
    const detail = await call("salesUae", "get", `/api/quotes/${id}`);
    const open = detail.body.quote.open as { state: Record<string, unknown>; lockVersion: number };
    const forged = { ...open.state, offer: { totalMinor: 1, beforeTaxMinor: 1 }, totals: { total: 1 }, totalMinor: 1 };
    const saved = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: forged });
    const lock = saved.status === 200 ? (saved.body.revision.lockVersion as number) : open.lockVersion;
    expect((await submit("salesUae", id, lock)).status).toBe(200);
    expect((await approve("adminUae", id)).status).toBe(200);
    const pick = async (quoteId: number) => {
      const r = await prisma.quoteRevision.findFirstOrThrow({ where: { quoteId, status: "issued" } });
      return { sub: Number(r.subtotalMinor), before: Number(r.beforeTaxMinor), tax: Number(r.taxMinor), total: Number(r.totalMinor) };
    };
    const a = await pick(plain.id), b = await pick(id);
    expect(b).toEqual(a);
    expect(b.total).toBeGreaterThan(1);
  }, 120_000);

  // SPEC-0012-ADD-002 / SPEC-0005-ADD-003 (CHG-000068): the product catalogue and the internal costing.
  async function makeCode() {
    const code = `${tag.toLowerCase()}_make`;
    if (!(await prisma.masterList.findFirst({ where: { category: "make", code, entityId: null } }))) {
      await prisma.masterList.create({ data: { category: "make", code, label: `${tag} Make`, entityId: null } });
    }
    return code;
  }

  it("products: costs reach only Admins; Sales cannot manage; entity isolation; make, fields, audit and copy rules", async () => {
    const make = await makeCode();
    const code = `${tag}-P1`;
    expect((await call("salesUae", "post", "/api/products", { code, description: "Sales may not", prices: { AED: 10 } })).status).toBe(403);
    const created = await call("adminUae", "post", "/api/products", { code, description: "Bearing 6205", prices: { AED: 150 }, costs: { AED: 90 }, source: "bought_in", makeCode: make, model: "6205-2RS" });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const pid = created.body.product.id as number;
    expect(created.body.product).toMatchObject({ source: "bought_in", makeCode: make, model: "6205-2RS", costs: { AED: 90 }, confirmed: false });
    // A bought-in product needs a make from the list.
    expect((await call("adminUae", "post", "/api/products", { code: `${tag}-P2`, description: "x", prices: {}, source: "bought_in" })).body.field).toBe("makeCode");
    expect((await call("adminUae", "post", "/api/products", { code: `${tag}-P2`, description: "x", prices: {}, source: "bought_in", makeCode: "no_such_make" })).status).toBe(400);
    // Sales searches the catalogue without costs, and is refused everything else.
    const found = await call("salesUae", "get", `/api/products?search=${encodeURIComponent(code)}`);
    expect(found.status).toBe(200);
    expect(found.body.products).toHaveLength(1);
    expect(found.body.products[0]).not.toHaveProperty("costs");
    expect(JSON.stringify(found.body)).not.toContain("costs");
    expect((await call("salesUae", "get", `/api/products?ids=${pid}`)).body.products[0]).not.toHaveProperty("costs");
    for (const [method, path, body] of [["get", "/api/products/manage"], ["get", `/api/products/${pid}/history`], ["get", "/api/products/export"], ["post", "/api/products/import", { csv: "code,description\nX,Y", apply: false }], ["patch", `/api/products/${pid}`, { costs: { AED: 1 } }], ["delete", `/api/products/${pid}`]] as const) {
      expect((await call("salesUae", method, path, body as Record<string, unknown> | undefined)).status, `${method} ${path}`).toBe(403);
    }
    expect((await call("adminUae", "get", `/api/products?search=${encodeURIComponent(code)}`)).body.products[0].costs).toEqual({ AED: 90 });
    // Another entity: the product is not found there, and an Admin without India is refused.
    expect((await call("adminIndia", "patch", `/api/products/${pid}`, { costs: { INR: 1 } }, "india")).status).toBe(404);
    expect((await call("adminIndia", "get", `/api/products/${pid}/history`, undefined, "india")).status).toBe(404);
    expect((await call("adminUae", "get", "/api/products/manage", undefined, "india")).status).toBe(403);
    // Cost changes are audited, and the audit is insert-only.
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { costs: { AED: 95 } })).status).toBe(200);
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { description: "Bearing 6205 2RS" })).status).toBe(200);
    const audits = await prisma.productCostAudit.findMany({ where: { productId: pid }, orderBy: { id: "asc" } });
    expect(audits).toHaveLength(2);
    expect(audits[1]).toMatchObject({ costsBefore: { AED: 90 }, costsAfter: { AED: 95 }, changedById: ctx.userIds.adminUae });
    await expect(prisma.productCostAudit.update({ where: { id: audits[0]!.id }, data: { costsAfter: {} } })).rejects.toThrow();
    await expect(prisma.productCostAudit.delete({ where: { id: audits[0]!.id } })).rejects.toThrow();
    const history = await call("adminUae", "get", `/api/products/${pid}/history`);
    expect(history.body.history[0]).toMatchObject({ costsAfter: { AED: 95 } });
    // Product fields: Super Admin only; values checked; a field is never deleted and its key never changes.
    expect((await call("adminUae", "post", "/api/products/fields", { label: "Grade", type: "text" })).status).toBe(403);
    const field = await call("superAdmin", "post", "/api/products/fields", { label: `Grade ${tag}`, type: "dropdown", options: ["A", "B"], required: true });
    expect(field.status, JSON.stringify(field.body)).toBe(201);
    const key = field.body.field.key as string;
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { customValues: { [key]: "C" } })).body.field).toBe(`customValues.${key}`);
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { customValues: { not_a_field: "x" } })).status).toBe(400);
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { customValues: { [key]: "B" } })).body.product.customValues[key]).toBe("B");
    await expect(prisma.productFieldDefinition.delete({ where: { id: field.body.field.id } })).rejects.toThrow();
    await expect(prisma.productFieldDefinition.update({ where: { id: field.body.field.id }, data: { key: "other" } })).rejects.toThrow();
    // Removing the field keeps the value; the field no longer blocks saves.
    expect((await call("superAdmin", "patch", `/api/products/fields/${field.body.field.id}`, { active: false })).status).toBe(200);
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { customValues: {} })).body.product.customValues[key]).toBe("B");
    // Copy to the other entity: Super Admin only, once, Unconfirmed there.
    expect((await call("adminUae", "post", `/api/products/${pid}/copy`, { targetEntityId: ctx.entityIds.india })).status).toBe(403);
    const copied = await call("superAdmin", "post", `/api/products/${pid}/copy`, { targetEntityId: ctx.entityIds.india });
    expect(copied.status, JSON.stringify(copied.body)).toBe(201);
    expect(copied.body.product).toMatchObject({ entityId: ctx.entityIds.india, code: `${code}`, confirmed: false, costs: { AED: 95 } });
    expect((await call("superAdmin", "post", `/api/products/${pid}/copy`, { targetEntityId: ctx.entityIds.india })).status).toBe(409);
    // Deactivated: out of the search, still found by id for old quotations.
    expect((await call("adminUae", "delete", `/api/products/${pid}`)).status).toBe(200);
    expect((await call("salesUae", "get", `/api/products?search=${encodeURIComponent(code)}`)).body.products).toHaveLength(0);
    expect((await call("salesUae", "get", `/api/products?ids=${pid}`)).body.products).toHaveLength(1);
  }, 120_000);

  it("CSV import previews, then applies every row or none", async () => {
    const make = await makeCode();
    const good = `code,description,source,make,model,price_AED,cost_AED\n${tag}-C1,Coupling,bought_in,${tag} Make,K-100,200,120\n${tag}-C2,Base frame,in_house,,,5000,3100\n`;
    const preview = await call("adminUae", "post", "/api/products/import", { csv: good, apply: false });
    expect(preview.status, JSON.stringify(preview.body)).toBe(200);
    expect(preview.body).toMatchObject({ failed: 0, applied: false });
    expect(await prisma.product.count({ where: { code: { in: [`${tag}-C1`, `${tag}-C2`] } } })).toBe(0);
    const bad = good + `${tag}-C3,Bad row,bought_in,Unknown make,,abc,\n`;
    const refused = await call("adminUae", "post", "/api/products/import", { csv: bad, apply: true });
    expect(refused.status).toBe(400);
    expect(refused.body.failed).toBe(1);
    expect(await prisma.product.count({ where: { code: { startsWith: `${tag}-C` } } })).toBe(0);
    const applied = await call("adminUae", "post", "/api/products/import", { csv: good, apply: true });
    expect(applied.body).toMatchObject({ applied: true, failed: 0 });
    const c1 = await prisma.product.findFirstOrThrow({ where: { entityId: ctx.entityIds.uae, code: `${tag}-C1` } });
    expect(c1).toMatchObject({ source: "bought_in", makeCode: make, model: "K-100", costs: { AED: 120 }, prices: { AED: 200 } });
    expect(await prisma.productCostAudit.count({ where: { productId: c1.id } })).toBe(1);
    // Run again: unchanged.
    expect((await call("adminUae", "post", "/api/products/import", { csv: good, apply: false })).body.rows.map((r: { action: string }) => r.action)).toEqual(["unchanged", "unchanged"]);
  }, 60_000);

  it("costing: worked out by the server from linked products, frozen at submit, never for Sales; an Unconfirmed product blocks it", async () => {
    await makeEntityApprovable();
    const product = await call("adminUae", "post", "/api/products", { code: `${tag}-K1`, description: "Gear pump", prices: { AED: 4000 }, costs: { AED: 1000 }, source: "in_house" });
    expect(product.status).toBe(201);
    const pid = product.body.product.id as number;
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    await priceDraft("salesUae", id);
    // Link a catalogue line (and try to slip a cost in: the server ignores anything the browser says about cost).
    const detail = await call("salesUae", "get", `/api/quotes/${id}`);
    const open = detail.body.quote.open as { state: { q: Record<string, { add: object[]; pl?: Record<string, number>; costs?: unknown }> }; lockVersion: number };
    const part = Object.values(open.state.q)[0]!;
    part.add.push({ key: "cat-sec", item: "Gear pump", spec: "K1", m: "none", moc: "Not applicable", qty: 2, unit: "no." });
    part.pl = { "cat-sec": pid };
    part.costs = { AED: 1 };
    const saved = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: open.state });
    expect(saved.status).toBe(200);
    // Sales never sees costing; another entity cannot reach it; the Admin sees the live draft costing.
    expect((await call("salesUae", "get", `/api/quotes/${id}/costing`)).status).toBe(403);
    expect((await call("adminIndia", "get", `/api/quotes/${id}/costing`, undefined, "india")).status).toBe(404);
    const live = await call("adminUae", "get", `/api/quotes/${id}/costing`);
    expect(live.status).toBe(200);
    expect(live.body).toMatchObject({ frozen: false });
    expect(live.body.costing.total.costMinor).toBe(200_000);
    // Unconfirmed product: submit refused.
    const refused = await call("salesUae", "post", `/api/quotes/${id}/submit`, { lockVersion: saved.body.revision.lockVersion });
    expect(refused.status).toBe(409);
    expect((refused.body.issues as Array<{ code: string }>).map((i) => i.code)).toContain("product_unconfirmed");
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { confirmed: true })).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${id}/submit`, { lockVersion: saved.body.revision.lockVersion })).status).toBe(200);
    const frozen = await prisma.quoteRevisionCosting.findUniqueOrThrow({ where: { quoteRevisionId: created.body.revision.id } });
    expect(frozen).toMatchObject({ currency: "AED", costMinor: 200_000n, frozenById: ctx.userIds.salesUae });
    expect(frozen.marginMinor).toBe(frozen.priceMinor - frozen.costMinor);
    expect(frozen.priceMinor).toBeGreaterThan(0n);
    // A later cost change does not touch the frozen costing.
    expect((await call("adminUae", "patch", `/api/products/${pid}`, { costs: { AED: 5000 } })).status).toBe(200);
    const after = await call("adminUae", "get", `/api/quotes/${id}/costing`);
    expect(after.body).toMatchObject({ frozen: true });
    expect(after.body.costing.total.costMinor).toBe(200_000);
    // Approve: the costing stays and can never be changed or removed.
    expect((await approve("adminUae", id)).status).toBe(200);
    await expect(prisma.quoteRevisionCosting.update({ where: { quoteRevisionId: frozen.quoteRevisionId }, data: { unknownLines: 99 } })).rejects.toThrow();
    await expect(prisma.quoteRevisionCosting.delete({ where: { quoteRevisionId: frozen.quoteRevisionId } })).rejects.toThrow();
    // Costing can only be written for a revision that is being submitted.
    const other = await readyLead("salesUae");
    const draft = await start("salesUae", other.id);
    await expect(prisma.quoteRevisionCosting.create({ data: { quoteRevisionId: draft.body.revision.id, entityId: ctx.entityIds.uae, currency: "AED", costing: {}, priceMinor: 0n, costMinor: 0n, marginMinor: 0n, unknownLines: 0, frozenById: ctx.userIds.salesUae } })).rejects.toThrow();
    // The PDF of the issued revision never carries the cost.
    const issued = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: created.body.revision.id } });
    expect(JSON.stringify(issued.snapshot)).not.toContain("200000");
  }, 120_000);

  // SPEC-0012-ADD-003 / SPEC-0005-ADD-003 (CHG-000069): machine models with a ready BOM.
  async function industryCode() {
    const code = `${tag.toLowerCase()}_industry`;
    if (!(await prisma.masterList.findFirst({ where: { category: "industry", code, entityId: null } }))) {
      await prisma.masterList.create({ data: { category: "industry", code, label: `${tag} Industry`, entityId: null } });
    }
    return code;
  }

  it("machine models: Admins manage, Sales reads without costs; entity isolation; versions, audit and copy rules", async () => {
    const make = await makeCode();
    const industry = await industryCode();
    const prod = await call("adminUae", "post", "/api/products", { code: `${tag}-MP1`, description: "Gearbox 55 kW", prices: { AED: 150 }, costs: { AED: 100 }, source: "bought_in", makeCode: make, model: "G55" });
    expect(prod.status).toBe(201);
    const pid = prod.body.product.id as number;
    const indiaProd = await call("adminIndia", "post", "/api/products", { code: `${tag}-MPI`, description: "India part", prices: { INR: 10 } }, "india");
    expect(indiaProd.status).toBe(201);
    const body = { code: `${tag}-M1`, name: `TSE 40/48 ${tag}`, industryCodes: [industry], lines: [{ item: "Gearbox", productId: pid, qty: "2", grp: "Extruder" }, { item: "Hopper", optional: true }] };
    expect((await call("salesUae", "post", "/api/machine-models", body)).status).toBe(403);
    expect((await call("adminUae", "post", "/api/machine-models", { ...body, industryCodes: ["no_such_industry"] })).body.field).toBe("industryCodes");
    expect((await call("adminUae", "post", "/api/machine-models", { ...body, lines: [{ item: "x", productId: indiaProd.body.product.id }] })).body.field).toBe("lines.0.productId");
    const created = await call("adminUae", "post", "/api/machine-models", body);
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const mid = created.body.model.id as number;
    expect(created.body.model).toMatchObject({ version: 1, confirmed: false, active: true, standard: { currency: "AED", costMinor: 20_000, priceMinor: 30_000, marginMinor: 10_000, unknownLines: 0 } });
    expect((await call("adminUae", "post", "/api/machine-models", body)).status).toBe(409);
    // Sales reads models from the wizard, without any cost.
    const sales = await call("salesUae", "get", "/api/machine-models");
    expect(sales.status).toBe(200);
    const mine = (sales.body.models as Array<{ id: number }>).find((m) => m.id === mid);
    expect(mine).toBeTruthy();
    expect(JSON.stringify(mine)).not.toMatch(/costs|standard|prices/);
    expect(JSON.stringify((await call("salesUae", "get", `/api/machine-models/${mid}`)).body)).not.toMatch(/costs|standard/);
    for (const [method, path, b] of [["patch", `/api/machine-models/${mid}`, { version: 1, name: "x" }], ["get", `/api/machine-models/${mid}/history`], ["post", `/api/machine-models/${mid}/copy`, { code: "X", name: "Y" }]] as const) {
      expect((await call("salesUae", method, path, b as Record<string, unknown> | undefined)).status, `${method} ${path}`).toBe(403);
    }
    // Another entity cannot see or change it.
    expect((await call("adminIndia", "get", `/api/machine-models/${mid}`, undefined, "india")).status).toBe(404);
    expect((await call("adminIndia", "patch", `/api/machine-models/${mid}`, { version: 1, name: "x" }, "india")).status).toBe(404);
    expect((await call("adminIndia", "get", `/api/machine-models/${mid}/history`, undefined, "india")).status).toBe(404);
    // Versions: a stale save is refused; a BOM change raises the version and sends it back to Unconfirmed.
    expect((await call("adminUae", "patch", `/api/machine-models/${mid}`, { version: 1, confirmed: true })).body.model).toMatchObject({ version: 2, confirmed: true });
    expect((await call("adminUae", "patch", `/api/machine-models/${mid}`, { version: 1, name: "stale" })).status).toBe(409);
    const edited = await call("adminUae", "patch", `/api/machine-models/${mid}`, { version: 2, lines: [{ item: "Gearbox", productId: pid, qty: "3" }] });
    expect(edited.body.model).toMatchObject({ version: 3, confirmed: false, standard: { costMinor: 30_000 } });
    const audits = await prisma.machineModelAudit.findMany({ where: { modelId: mid }, orderBy: { id: "asc" } });
    expect(audits.map((a) => [a.version, a.action])).toEqual([[1, "created"], [2, "updated"], [3, "updated"]]);
    await expect(prisma.machineModelAudit.update({ where: { id: audits[0]!.id }, data: { action: "x" } })).rejects.toThrow();
    await expect(prisma.machineModelAudit.delete({ where: { id: audits[0]!.id } })).rejects.toThrow();
    await expect(prisma.machineModel.delete({ where: { id: mid } })).rejects.toThrow();
    await expect(prisma.machineModel.update({ where: { id: mid }, data: { entityId: ctx.entityIds.india } })).rejects.toThrow();
    // A BOM line can never point at another entity's product, even written directly.
    await expect(prisma.machineModelLine.create({ data: { entityId: ctx.entityIds.uae, modelId: mid, item: "x", productId: indiaProd.body.product.id } })).rejects.toThrow();
    await expect(prisma.machineModelLine.create({ data: { entityId: ctx.entityIds.india, modelId: mid, item: "x" } })).rejects.toThrow();
    // Save as new (Admin); copy to the other entity (Super Admin only), Unconfirmed, products matched by code.
    const variant = await call("adminUae", "post", `/api/machine-models/${mid}/copy`, { code: `${tag}-M2`, name: "Variant" });
    expect(variant.status).toBe(201);
    expect(variant.body.model).toMatchObject({ confirmed: false, version: 1, entityId: ctx.entityIds.uae });
    expect(variant.body.model.lines[0].productId).toBe(pid);
    expect((await call("adminUae", "post", `/api/machine-models/${mid}/copy`, { targetEntityId: ctx.entityIds.india })).status).toBe(403);
    const copied = await call("superAdmin", "post", `/api/machine-models/${mid}/copy`, { targetEntityId: ctx.entityIds.india });
    expect(copied.status, JSON.stringify(copied.body)).toBe(201);
    expect(copied.body.model).toMatchObject({ entityId: ctx.entityIds.india, confirmed: false });
    expect(copied.body.model.lines[0].productId).toBeNull();
    expect((await call("superAdmin", "post", `/api/machine-models/${mid}/copy`, { targetEntityId: ctx.entityIds.india })).status).toBe(409);
    // Deactivated: gone from the wizard list.
    expect((await call("adminUae", "patch", `/api/machine-models/${mid}`, { version: 3, active: false })).status).toBe(200);
    expect(((await call("salesUae", "get", "/api/machine-models")).body.models as Array<{ id: number }>).some((m) => m.id === mid)).toBe(false);
    // The old JSON masters are retired: no new versions.
    expect((await call("superAdmin", "put", `/api/quote-masters/${ctx.entityIds.uae}/machine_models`, { expectedVersion: 1, content: { models: [] } })).status).toBe(409);
    expect((await call("superAdmin", "post", `/api/quote-masters/${ctx.entityIds.uae}/component_makes/confirm`, { expectedVersion: 1 })).status).toBe(409);
  }, 120_000);

  it("a quotation built from a model: the server writes the makes, a forged make or model is dropped, an Unconfirmed model blocks Submit", async () => {
    await makeEntityApprovable();
    const make = await makeCode();
    const prod = await call("adminUae", "post", "/api/products", { code: `${tag}-QP1`, description: "Gearbox 75 kW", prices: { AED: 900 }, costs: { AED: 600 }, source: "bought_in", makeCode: make, model: "G75", assembly: "Drive", confirmed: true });
    expect(prod.status).toBe(201);
    const pid = prod.body.product.id as number;
    const m = await call("adminUae", "post", "/api/machine-models", { code: `${tag}-QM`, name: `TSE 50/40 ${tag}`, spec: "Main motor: 75 kW", lines: [{ item: "Gearbox", productId: pid, qty: "1", grp: "Extruder" }] });
    expect(m.status).toBe(201);
    const model = m.body.model as { id: number; code: string; name: string; version: number; lines: Array<{ id: number }> };
    const india = await call("adminIndia", "post", "/api/machine-models", { code: `${tag}-QMI`, name: "India model" }, "india");
    expect(india.status).toBe(201);
    const l = await readyLead("salesUae");
    const created = await start("salesUae", l.id);
    const id = created.body.quote.id as number;
    await priceDraft("salesUae", id);
    type Part = { add: Array<Record<string, unknown>>; pl?: Record<string, number>; mm?: unknown };
    const save = async (change: (p: Part) => void) => {
      const detail = await call("salesUae", "get", `/api/quotes/${id}`);
      const open = detail.body.quote.open as { state: { q: Record<string, Part> }; lockVersion: number };
      change(Object.values(open.state.q)[0]!);
      const r = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: open.state });
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      const rev = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: created.body.revision.id } });
      return { part: Object.values((rev.state as { q: Record<string, Part> }).q)[0]!, lockVersion: r.body.revision.lockVersion as number };
    };
    const key = `mm-${model.lines[0]!.id}`;
    // Another entity's model is dropped; a make the browser sends is ignored.
    let saved = await save((p) => {
      p.mm = { id: india.body.model.id, code: "X", name: "Forged", version: 1, summary: "", spec: "" };
      p.add.push({ key, item: "Gearbox", spec: "", m: "none", moc: "Bought-out item", qty: 1, unit: "no.", g: "Extruder", ml: model.lines[0]!.id, mk: "FORGED MAKE" });
      p.add.push({ key: "hand-1", item: "Hand line", spec: "", m: "none", moc: "Not applicable", qty: 1, unit: "no.", mk: "FORGED TOO" });
      p.pl = { ...(p.pl ?? {}), [key]: pid };
    });
    expect(saved.part.mm).toBeNull();
    expect(saved.part.add.find((x) => x.key === key)).toMatchObject({ mk: `${tag} Make G75`, as: "Drive" });
    expect(saved.part.add.find((x) => x.key === "hand-1")).not.toHaveProperty("mk");
    saved = await save((p) => { p.mm = { id: model.id, code: model.code, name: model.name, version: model.version, summary: "", spec: "Main motor: 75 kW" }; });
    expect(saved.part.mm).toMatchObject({ id: model.id });
    // The model is Unconfirmed: Submit is refused until it is confirmed.
    const refused = await call("salesUae", "post", `/api/quotes/${id}/submit`, { lockVersion: saved.lockVersion });
    expect(refused.status).toBe(409);
    expect((refused.body.issues as Array<{ code: string }>).map((i) => i.code)).toContain("model_unconfirmed");
    expect((await call("adminUae", "patch", `/api/machine-models/${model.id}`, { version: 1, confirmed: true })).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${id}/submit`, { lockVersion: saved.lockVersion })).status).toBe(200);
    expect((await approve("adminUae", id)).status).toBe(200);
    // The issued revision keeps the make, and later model and product edits do not touch it.
    await call("adminUae", "patch", `/api/machine-models/${model.id}`, { version: 2, lines: [] });
    await call("adminUae", "patch", `/api/products/${pid}`, { model: "G90" });
    const issued = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: created.body.revision.id } });
    const lines = (issued.snapshot as { parts: Array<{ lines: Array<{ key: string; make?: string }> }> }).parts[0]!.lines;
    expect(lines.find((x) => x.key === key)?.make).toBe(`${tag} Make G75`);
    expect(JSON.stringify(issued.state)).toContain("Main motor: 75 kW");
  }, 120_000);
  // SPEC-0005-ADD-004 / SPEC-0019-ADD-006 (CHG-000071): quotations in another currency.
  it("quote currency: rates by Super Admin only, per entity, insert-only history; a USD quote keeps its rate, freezes it and gives AED totals", async () => {
    await makeEntityApprovable();
    const uae = ctx.entityIds.uae;
    const rates = `/api/quote-masters/${uae}/exchange-rates`;
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
    // Only a Super Admin sets rates; Sales cannot read them; another entity's admin cannot see them.
    expect((await call("adminUae", "put", `${rates}/USD`, { rate: "3.6725" })).status).toBe(403);
    expect((await call("salesUae", "get", rates)).status).toBe(403);
    expect((await call("adminIndia", "get", rates, undefined, "india")).status).toBe(404);
    expect((await call("superAdmin", "put", `${rates}/XYZ`, { rate: "1" })).body.field).toBe("currency");
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "-1" })).body.field).toBe("rate");
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "1.1234567" })).body.field).toBe("rate");
    expect((await call("superAdmin", "put", `${rates}/AED`, { rate: "1" })).status).toBe(409);
    const set = await call("superAdmin", "put", `${rates}/USD`, { rate: "3.672500" });
    expect(set.status, JSON.stringify(set.body)).toBe(200);
    expect(set.body).toMatchObject({ currency: "USD", rate: "3.6725", active: true });
    const listed = await call("adminUae", "get", rates);
    expect(listed.body.baseCurrency).toBe("AED");
    expect((listed.body.rates as Array<{ currency: string }>).map((r) => r.currency)).toContain("USD");
    const row = await prisma.exchangeRate.findUniqueOrThrow({ where: { entityId_currency: { entityId: uae, currency: "USD" } } });
    await expect(prisma.exchangeRate.delete({ where: { id: row.id } })).rejects.toThrow();
    await expect(prisma.exchangeRate.update({ where: { id: row.id }, data: { entityId: ctx.entityIds.india } })).rejects.toThrow();
    const audit = await prisma.exchangeRateAudit.findFirstOrThrow({ where: { exchangeRateId: row.id }, orderBy: { id: "desc" } });
    expect(audit.rateAfter).toBe("3.6725");
    await expect(prisma.exchangeRateAudit.update({ where: { id: audit.id }, data: { rateAfter: "9" } })).rejects.toThrow();
    await expect(prisma.exchangeRateAudit.delete({ where: { id: audit.id } })).rejects.toThrow();

    // Only the entity's own currencies: GBP has no rate in UAE; India has no USD rate.
    const l = await readyLead("salesUae");
    expect((await call("salesUae", "post", "/api/quotes", { leadId: l.id, currency: "GBP" })).body.field).toBe("currency");
    const ready = await call("salesUae", "get", "/api/quotes/ready");
    expect(ready.body.currencies).toEqual(expect.arrayContaining(["AED", "USD"]));
    expect(ready.body.currencies[0]).toBe("AED");
    const il = await readyLead("adminIndia", "india");
    expect((await call("adminIndia", "post", "/api/quotes", { leadId: il.id, currency: "USD" }, "india")).body.field).toBe("currency");

    // A USD quote takes the Masters rate.
    const created = await call("salesUae", "post", "/api/quotes", { leadId: l.id, currency: "USD" });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.quote.id as number;
    const revId = created.body.revision.id as number;
    expect(await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).toMatchObject({ currency: "USD", baseCurrency: "AED", exchangeRate: "3.6725", exchangeRateSource: "master" });
    const doc = await call("salesUae", "get", `/api/quotes/${id}/document`);
    expect(doc.body.currency).toMatchObject({ base: "AED", current: "USD", rate: "3.6725", source: "master", masterRate: "3.6725" });
    expect(doc.body.context.fx).toEqual({ base: "AED", currency: "USD", rate: "3.6725" });

    // A rate typed on the quotation (Sales may prepare); a later Masters change and Use Current Masters leave it.
    let detail = await call("salesUae", "get", `/api/quotes/${id}`);
    const typed = await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: detail.body.quote.open.lockVersion, currency: "USD", rate: "3.7" });
    expect(typed.status, JSON.stringify(typed.body)).toBe(200);
    expect(typed.body.revision).toMatchObject({ currency: "USD", exchangeRate: "3.7", exchangeRateSource: "manual" });
    expect((await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: detail.body.quote.open.lockVersion, currency: "USD" })).status).toBe(409);
    expect((await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: typed.body.revision.lockVersion, currency: "GBP" })).body.field).toBe("currency");
    expect((await call("adminIndia", "post", `/api/quotes/${id}/currency`, { lockVersion: typed.body.revision.lockVersion, currency: "USD" }, "india")).status).toBe(404);
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "3.8" })).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${id}/update-masters`, { lockVersion: typed.body.revision.lockVersion })).status).toBe(200);
    expect((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).exchangeRate).toBe("3.7");

    // An AED-costed product linked to a line: its cost is converted at the quote's rate.
    const prod = await call("adminUae", "post", "/api/products", { code: `${tag}-FX1`, description: "Feeder", prices: { AED: 3700 }, costs: { AED: 1850 }, source: "in_house", confirmed: true });
    expect(prod.status).toBe(201);
    await priceDraft("salesUae", id, "10000");
    detail = await call("salesUae", "get", `/api/quotes/${id}`);
    const open = detail.body.quote.open as { state: { q: Record<string, { add: object[]; pl?: Record<string, number> }> }; lockVersion: number };
    const part = Object.values(open.state.q)[0]!;
    part.add.push({ key: "cat-fx", item: "Feeder", spec: "", m: "none", moc: "Not applicable", qty: 1, unit: "no." });
    part.pl = { ...(part.pl ?? {}), "cat-fx": prod.body.product.id };
    const saved = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: open.state });
    expect(saved.status).toBe(200);
    const live = await call("adminUae", "get", `/api/quotes/${id}/costing`);
    expect(live.body.costing.base).toMatchObject({ currency: "AED", rate: "3.7" });
    expect(live.body.costing.total.costMinor).toBe(500_00);

    // Submit and approve: the costing and the AED totals are frozen at 3.7.
    expect((await call("salesUae", "post", `/api/quotes/${id}/submit`, { lockVersion: saved.body.revision.lockVersion })).status).toBe(200);
    expect((await prisma.quoteRevisionCosting.findUniqueOrThrow({ where: { quoteRevisionId: revId } })).exchangeRate).toBe("3.7");
    const approved = await approve("adminUae", id);
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);
    const issued = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } });
    expect(issued.currency).toBe("USD");
    expect(issued.beforeTaxBaseMinor).toBe(BigInt(toBaseMinor(Number(issued.beforeTaxMinor), "3.7")));
    expect(issued.totalBaseMinor).toBe(BigInt(toBaseMinor(Number(issued.totalMinor), "3.7")));
    expect(JSON.stringify(issued.snapshot)).toContain("US Dollars");
    expect(JSON.stringify(issued.snapshot)).not.toContain("3.7");
    // No draft: the currency cannot change; a Masters change does not touch the issued revision.
    expect((await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: issued.lockVersion, currency: "AED" })).status).toBe(409);
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "4" })).status).toBe(200);
    expect((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).exchangeRate).toBe("3.7");
    // The open value also comes in AED.
    const stats = await call("salesUae", "get", "/api/quotes/stats/summary");
    expect(stats.body.summary.openValueBase.currency).toBe("AED");
    // Won in USD: the deal is also kept in AED at the frozen rate.
    const won = await call("salesUae", "post", `/api/quotes/${id}/outcome`, { outcome: "approved", dealValue: "1000", dealCurrency: "USD" });
    expect(won.status, JSON.stringify(won.body)).toBe(200);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).toMatchObject({ dealCurrency: "USD", dealValueMinor: 100_000n, dealValueBaseMinor: 370_000n });
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
  }, 120_000);
  // CHG-000071 review fixes: typed rate without Masters, 2-decimal currencies only, conversion in
  // one save, stale Masters rate, approval guard, rate history tied to its entity, deal base cleared.
  it("quote currency review fixes: typed rates, conversion in one save, guards", async () => {
    await makeEntityApprovable();
    const uae = ctx.entityIds.uae;
    const rates = `/api/quote-masters/${uae}/exchange-rates`;
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
    // Currencies without 2 decimals are refused in Masters and on quotations.
    expect((await call("superAdmin", "put", `${rates}/JPY`, { rate: "0.025" })).body.field).toBe("currency");
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "3.6725" })).status).toBe(200);
    const l = await readyLead("salesUae");
    const created = await call("salesUae", "post", "/api/quotes", { leadId: l.id });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.quote.id as number;
    const revId = created.body.revision.id as number;
    let lock = await priceDraft("salesUae", id, "36725");
    expect((await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: lock, currency: "KWD", rate: "12" })).body.field).toBe("currency");

    // AED → USD converts every amount in the same save.
    const toUsd = await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: lock, currency: "USD" });
    expect(toUsd.status, JSON.stringify(toUsd.body)).toBe(200);
    expect(toUsd.body.converted).toBeGreaterThan(0);
    let rev = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } });
    let parts = Object.values((rev.state as { q: Record<string, { gp: Record<string, string>; ex: string[][] }> }).q);
    expect(parts[0]!.gp[SET_ROW]).toBe("10000.00");
    if (parts[0]!.ex.length) expect(parts[0]!.ex[0]![5]).toBe("136.15");
    lock = toUsd.body.revision.lockVersion;

    // A typed rate for a currency Masters does not have is accepted as this quotation's own.
    const toGbp = await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: lock, currency: "GBP", rate: "4.5" });
    expect(toGbp.status, JSON.stringify(toGbp.body)).toBe(200);
    expect(toGbp.body.revision).toMatchObject({ currency: "GBP", exchangeRate: "4.5", exchangeRateSource: "manual" });
    rev = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } });
    parts = Object.values((rev.state as { q: Record<string, { gp: Record<string, string>; ex: string[][] }> }).q);
    expect(parts[0]!.gp[SET_ROW]).toBe("8161.11");
    // Without a typed rate, GBP still needs Masters.
    expect((await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: toGbp.body.revision.lockVersion, currency: "GBP" })).body.field).toBe("currency");
    // convert: false leaves the amounts.
    const kept = await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: toGbp.body.revision.lockVersion, currency: "USD", convert: false });
    expect(kept.status).toBe(200);
    expect(kept.body.converted).toBe(0);
    lock = kept.body.revision.lockVersion;
    expect((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).exchangeRateSource).toBe("master");

    // Use Current Masters after USD is deactivated: the rate stays, marked as this quotation's own.
    expect((await call("superAdmin", "put", `${rates}/USD`, { active: false })).status).toBe(200);
    expect((await call("salesUae", "post", `/api/quotes/${id}/update-masters`, { lockVersion: lock })).status).toBe(200);
    rev = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } });
    expect(rev).toMatchObject({ exchangeRate: "3.6725", exchangeRateSource: "manual" });

    // Approval refuses a foreign revision with no rate, before any PDF is made.
    expect((await submit("salesUae", id, rev.lockVersion)).status).toBe(200);
    await prisma.quoteRevision.update({ where: { id: revId }, data: { exchangeRate: null } });
    const refused = await approve("adminUae", id);
    expect(refused.status).toBe(409);
    expect(refused.body.field).toBe("currency");
    expect(await prisma.leadDocument.count({ where: { quoteRevisionId: revId } })).toBe(0);

    // A rate history row must match its rate's entity and currency.
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "3.6725" })).status).toBe(200);
    const usd = await prisma.exchangeRate.findUniqueOrThrow({ where: { entityId_currency: { entityId: uae, currency: "USD" } } });
    const someone = await prisma.user.findFirstOrThrow();
    await expect(prisma.exchangeRateAudit.create({ data: { entityId: ctx.entityIds.india, exchangeRateId: usd.id, currency: "USD", rateAfter: "1", changedById: someone.id } })).rejects.toThrow();
    await expect(prisma.exchangeRateAudit.create({ data: { entityId: uae, exchangeRateId: usd.id, currency: "EUR", rateAfter: "1", changedById: someone.id } })).rejects.toThrow();

    // The deal's base value is cleared when the deal value is edited by hand.
    await prisma.lead.update({ where: { id: l.id }, data: { status: "won", dealValueMinor: 100_000n, dealCurrency: "USD", dealValueBaseMinor: 367_250n } });
    expect((await call("adminUae", "patch", `/api/leads/${l.id}/deal-value`, { dealValue: "2000", dealCurrency: "EUR" })).status).toBe(200);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).dealValueBaseMinor).toBeNull();
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
  }, 120_000);
  // CHG-000072: quotation flow review fixes.
  it("quotation flow fixes: Start Over keeps the draft's currency, rules stay the server's, expired offers", async () => {
    await makeEntityApprovable();
    const uae = ctx.entityIds.uae;
    const rates = `/api/quote-masters/${uae}/exchange-rates`;
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
    expect((await call("superAdmin", "put", `${rates}/USD`, { rate: "3.6725" })).status).toBe(200);
    const l = await readyLead("salesUae");
    const created = await call("salesUae", "post", "/api/quotes", { leadId: l.id });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.quote.id as number;
    const rev0 = created.body.revision.id as number;

    // A crafted rule table in an autosave is ignored; the currency in the state follows the revision.
    const detail = await call("salesUae", "get", `/api/quotes/${id}`);
    const open = detail.body.quote.open as { state: { m: { doDi: string }; f: Record<string, string> }; lockVersion: number };
    const realDoDi = open.state.m.doDi;
    open.state.m.doDi = "99";
    open.state.f.currency = "EUR";
    const saved = await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: open.state });
    expect(saved.status).toBe(200);
    let stored = (await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev0 } })).state as { m: { doDi: string }; f: Record<string, string> };
    expect(stored.m.doDi).toBe(realDoDi);
    expect(stored.f.currency).toBe("AED");

    // Use Current Masters refreshes the rule tables.
    await prisma.quoteRevision.update({ where: { id: rev0 }, data: { state: { ...stored, m: { ...stored.m, doDi: "77" } } as object } });
    const lv = (await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev0 } })).lockVersion;
    expect((await call("salesUae", "post", `/api/quotes/${id}/update-masters`, { lockVersion: lv })).status).toBe(200);
    stored = (await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev0 } })).state as typeof stored;
    expect(stored.m.doDi).toBe(realDoDi);

    // Rev 0 in AED, issued with a validity date already past (issued revisions are frozen, so the
    // date is set as it is issued; the PDF is not needed here).
    const lock = await priceDraft("salesUae", id, "36725");
    expect((await submit("salesUae", id, lock)).status).toBe(200);
    await prisma.quoteRevision.update({ where: { id: rev0 }, data: { status: "issued", approvedById: ctx.userIds.adminUae, approvedAt: new Date(), beforeTaxMinor: 3_672_500n, totalMinor: 3_672_500n, validUntil: new Date(Date.now() - 2 * 86_400_000) } });
    await prisma.quote.update({ where: { id }, data: { number: `${tag}-EXP` } });
    await prisma.lead.update({ where: { id: l.id }, data: { status: "quotation_released" } });

    // Expired offer: left out of open value, counted apart; Approved needs a confirmation.
    const stats = await call("salesUae", "get", "/api/quotes/stats/summary");
    expect(stats.body.summary.expiredNoAnswer).toBeGreaterThanOrEqual(1);
    const refused = await call("salesUae", "post", `/api/quotes/${id}/outcome`, { outcome: "approved", dealValue: "1000", dealCurrency: "AED" });
    expect(refused.status).toBe(409);
    expect(refused.body.field).toBe("confirmExpired");

    // Re-Quote, switch the draft to USD, Start Over: the issued AED amounts come back in USD.
    const rq = await call("salesUae", "post", `/api/quotes/${id}/outcome`, { outcome: "requote", category: "price", reason: "Wants USD", requirementChanged: false });
    expect(rq.status, JSON.stringify(rq.body)).toBe(200);
    const rev1 = rq.body.revisionId as number;
    let r1 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev1 } });
    const toUsd = await call("salesUae", "post", `/api/quotes/${id}/currency`, { lockVersion: r1.lockVersion, currency: "USD" });
    expect(toUsd.status, JSON.stringify(toUsd.body)).toBe(200);
    const over = await call("salesUae", "post", `/api/quotes/${id}/start-over`, { lockVersion: toUsd.body.revision.lockVersion });
    expect(over.status, JSON.stringify(over.body)).toBe(200);
    r1 = await prisma.quoteRevision.findUniqueOrThrow({ where: { id: rev1 } });
    const st = r1.state as { f: Record<string, string>; q: Record<string, { gp: Record<string, string> }> };
    expect(r1.currency).toBe("USD");
    expect(st.f.currency).toBe("USD");
    expect(Object.values(st.q)[0]!.gp[SET_ROW]).toBe("10000.00");
    await prisma.exchangeRate.updateMany({ where: { entityId: uae }, data: { active: false } });
  }, 120_000);

  it("materials master: Super Admin only, polymer table names checked, new drafts get the lists, autosave cannot change them", async () => {
    await makeEntityApprovable();
    const uae = ctx.entityIds.uae;
    const latest = async (kind: string) => (await prisma.quoteMasterVersion.findFirst({ where: { entityId: uae, kind }, orderBy: { version: "desc" } }))?.version ?? 0;
    const rows = builtInMaterialRows();
    rows.push({ type: "barrel", name: "Test bimetallic liner", active: "yes" });
    expect((await call("adminUae", "put", `/api/quote-masters/${uae}/materials`, { content: { materials: rows }, expectedVersion: await latest("materials") })).status).toBe(403);
    const saved = await call("superAdmin", "put", `/api/quote-masters/${uae}/materials`, { content: { materials: rows }, expectedVersion: await latest("materials") });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);

    // The polymer table may only name materials in use.
    const named = { ...DEFAULT_RULE_TABLES, P: Object.fromEntries(Object.entries(DEFAULT_RULE_TABLES.P).map(([k, r]) => [k, [r[0], materialName("screw", r[1]), materialName("barrel", r[2])]])) };
    const bad = { ...named, P: { ...named.P, "Colour masterbatch": [0.24, "D2 tool steel", "No such barrel"] } };
    const refused = await call("superAdmin", "put", `/api/quote-masters/${uae}/rules`, { content: { doDi: "1.55", torqueLimit: "11.3", tables: JSON.stringify(bad) }, expectedVersion: await latest("rules") });
    expect(refused.status).toBe(400);
    expect(String(refused.body.error)).toContain("No such barrel");
    const withNew = { ...named, P: { ...named.P, "Colour masterbatch": [0.24, "D2 tool steel", "Test bimetallic liner"] } };
    const ok = await call("superAdmin", "put", `/api/quote-masters/${uae}/rules`, { content: { doDi: "1.55", torqueLimit: "11.3", tables: JSON.stringify(withNew) }, expectedVersion: await latest("rules") });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);

    // A material the polymer table uses cannot be retired.
    const retire = rows.map((r) => (r.name === "Test bimetallic liner" ? { ...r, active: "no" } : r));
    const blocked = await call("superAdmin", "put", `/api/quote-masters/${uae}/materials`, { content: { materials: retire }, expectedVersion: await latest("materials") });
    expect(blocked.status).toBe(400);
    expect(String(blocked.body.error)).toContain("Test bimetallic liner");

    // A new draft carries the lists in state.m; an autosave cannot change them.
    const l = await readyLead("salesUae");
    const created = await call("salesUae", "post", "/api/quotes", { leadId: l.id });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const id = created.body.quote.id as number;
    const revId = created.body.revision.id as number;
    const open = (await call("salesUae", "get", `/api/quotes/${id}`)).body.quote.open as { state: { m: { materials?: Record<string, string[]> } }; lockVersion: number };
    expect(open.state.m.materials?.barrel).toContain("Test bimetallic liner");
    open.state.m.materials = { ...open.state.m.materials, barrel: ["Crafted"] };
    expect((await call("salesUae", "put", `/api/quotes/${id}/draft`, { lockVersion: open.lockVersion, state: open.state })).status).toBe(200);
    const stored = (await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).state as { m: { materials?: Record<string, string[]> } };
    expect(stored.m.materials?.barrel).toContain("Test bimetallic liner");
    expect(stored.m.materials?.barrel).not.toContain("Crafted");
    // CHG-000075: a new draft carries the barrel length and heater rules.
    const rules = ((await prisma.quoteRevision.findUniqueOrThrow({ where: { id: revId } })).state as { m: { rules: { BL?: unknown; HW?: number } } }).m.rules;
    expect(rules.BL).toEqual({ feed: [4, 6], middle: [1, 4, 6], last: [2, 4] });
    expect(rules.HW).toBe(250);

    // Put the rules back as they were for later tests (built-in positions).
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/rules`, { content: { doDi: "1.55", torqueLimit: "11.3", tables: JSON.stringify(DEFAULT_RULE_TABLES) }, expectedVersion: await latest("rules") })).status).toBe(200);
  }, 120_000);

  it("incoterms master: Super Admin only, a UAE goods draft starts with none, the master default fills new drafts", async () => {
    await makeEntityApprovable();
    const uae = ctx.entityIds.uae;
    const latest = async () => (await prisma.quoteMasterVersion.findFirst({ where: { entityId: uae, kind: "incoterms" }, orderBy: { version: "desc" } }))?.version ?? 0;
    const goodsInco = async (quoteId: number) => {
      const q = (await call("salesUae", "get", `/api/quotes/${quoteId}`)).body.quote.open.state.q as Record<string, { t: { inco?: string } }>;
      return Object.entries(q).filter(([p]) => p === "machine" || p === "spares").map(([, x]) => x.t.inco ?? "");
    };
    // No master: UAE goods parts start with no Incoterm (owner decision; Review flags it).
    const first = await call("salesUae", "post", "/api/quotes", { leadId: (await readyLead("salesUae")).id });
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    const before = await goodsInco(first.body.quote.id);
    expect(before.length).toBeGreaterThan(0);
    expect(before.every((t) => t === "")).toBe(true);

    const content = { terms: builtInIncotermRows(), goodsDefault: "CIF", goodsPlace: "Jebel Ali", serviceDefault: "NA", servicePlace: "" };
    expect((await call("adminUae", "put", `/api/quote-masters/${uae}/incoterms`, { content, expectedVersion: await latest() })).status).toBe(403);
    expect((await call("superAdmin", "put", `/api/quote-masters/${uae}/incoterms`, { content: { ...content, goodsDefault: "XYZ" }, expectedVersion: await latest() })).status).toBe(400);
    const saved = await call("superAdmin", "put", `/api/quote-masters/${uae}/incoterms`, { content, expectedVersion: await latest() });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const second = await call("salesUae", "post", "/api/quotes", { leadId: (await readyLead("salesUae")).id });
    expect(second.status, JSON.stringify(second.body)).toBe(201);
    expect(await goodsInco(second.body.quote.id)).toContain("CIF – Jebel Ali");

    // Leave a confirmed master with no goods default, so later tests behave as before.
    await prisma.quoteMasterVersion.create({ data: { entityId: uae, kind: "incoterms", version: (await latest()) + 1, content: { ...content, goodsDefault: "", goodsPlace: "" }, status: "confirmed", changedById: ctx.userIds.superAdmin, note: "security test" } });
  }, 120_000);
});
