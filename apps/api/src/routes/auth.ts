import bcrypt from "bcryptjs";
import { Router } from "express";
import type { Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { sendMail, smtpConfigured } from "../lib/mailer.js";
import { prisma } from "../lib/prisma.js";
import { toPublicUser } from "../lib/publicUser.js";
import { toSessionUser } from "../lib/sessionUser.js";
import { generateTempPassword } from "../lib/tempPassword.js";
import { buildForgotPasswordEmail } from "../lib/email/forgotPasswordEmail.js";
import { invalidateUserSessions } from "../lib/invalidateUserSessions.js";
import { hasEdgeWhitespace, PASSWORD_EDGE_SPACE_MESSAGE } from "../lib/passwordRules.js";
import { rotateCsrfSecret } from "../middleware/csrf.js";
import { requireAuth } from "../middleware/requireAuth.js";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().trim().email(),
});

const entitySchema = z.object({
  entityId: z.number().int().positive(),
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(255),
  jobTitle: z.string().trim().max(255).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().max(255).optional(),
  newPasswordConfirm: z.string().optional(),
});

const INVALID_LOGIN = "Invalid email or password";
const FORGOT_OK = "If that email is registered, we sent a temporary password.";

const loginWindowMs = 15 * 60 * 1000;
const loginMax = 5;

const skipRateLimitInTest = () => process.env.NODE_ENV === "test";

const loginIpLimiter = rateLimit({
  windowMs: loginWindowMs,
  max: loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: skipRateLimitInTest,
  message: { error: "Too many login attempts. Try again later." },
});

const loginEmailLimiter = rateLimit({
  windowMs: loginWindowMs,
  max: loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: skipRateLimitInTest,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return email ? `email:${email}` : `ip:${req.ip ?? "unknown"}`;
  },
  message: { error: "Too many login attempts. Try again later." },
});

const forgotLimiter = rateLimit({
  windowMs: loginWindowMs,
  max: loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipRateLimitInTest,
  message: { error: "Too many reset attempts. Try again later." },
});

export const authRouter = Router();

function webOrigin() {
  return (process.env.WEB_ORIGIN ?? "http://localhost:5173").replace(/\/$/, "");
}

async function initializeSessionEntity(req: import("express").Request, userId: number) {
  // Sprint 0.2E.2A: select the lowest-id *active* granted entity, not merely the lowest-id
  // granted entity. toSessionUser() no longer falls back past an invalid selection on its own
  // (that fallback is reserved for genuinely normal initial selection, which happens here, at
  // login) — so an inactive-but-granted entity must never be the one actually stored in the
  // session to begin with.
  const grants = await prisma.userEntityAccess.findMany({
    where: { userId },
    orderBy: { entityId: "asc" },
    select: { entityId: true, entity: { select: { active: true } } },
  });
  const firstActiveGrant = grants.find((grant) => grant.entity.active);
  if (firstActiveGrant) {
    req.session.activeEntityId = firstActiveGrant.entityId;
  }
}

function saveSessionUser(req: Request, res: Response, userId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) {
        reject(err);
        return;
      }
      req.session.userId = userId;
      rotateCsrfSecret(req, res);
      initializeSessionEntity(req, userId)
        .then(() => {
          req.session.save((saveErr) => {
            if (saveErr) {
              reject(saveErr);
              return;
            }
            resolve();
          });
        })
        .catch(reject);
    });
  });
}

authRouter.post("/login", loginIpLimiter, loginEmailLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: INVALID_LOGIN });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.active) {
    res.status(401).json({ error: INVALID_LOGIN });
    return;
  }

  const passwordOk = await bcrypt.compare(parsed.data.password, user.password);
  if (!passwordOk) {
    res.status(401).json({ error: INVALID_LOGIN });
    return;
  }

  await saveSessionUser(req, res, user.id);
  res.json({ user: await toSessionUser(user, req.session.activeEntityId) });
});

authRouter.post("/logout", (req, res) => {
  // Regenerate rather than destroy: the old session is still dropped from the
  // store, and the caller keeps a valid CSRF token for the next login.
  req.session.regenerate((err) => {
    if (err) {
      res.status(500).json({ error: "Could not log out" });
      return;
    }
    rotateCsrfSecret(req, res);
    req.session.save((saveErr) => {
      if (saveErr) {
        res.status(500).json({ error: "Could not log out" });
        return;
      }
      res.json({ ok: true });
    });
  });
});

authRouter.get("/me", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) {
    req.session.destroy(() => {
      res.status(401).json({ error: "Unauthorized" });
    });
    return;
  }

  res.json({ user: await toSessionUser(user, req.session.activeEntityId) });
});

authRouter.patch("/entity", requireAuth, async (req, res) => {
  const parsed = entitySchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "entityId"), issue?.message ?? "Invalid input");
    return;
  }

  const actor = res.locals.user as ReturnType<typeof toPublicUser>;
  const user = await prisma.user.findUnique({ where: { id: actor.id } });
  if (!user || !user.active) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const grants = await prisma.userEntityAccess.findMany({
    where: { userId: user.id },
    select: { entityId: true, entity: { select: { active: true } } },
  });
  const grant = grants.find((row) => row.entityId === parsed.data.entityId);
  if (!grant) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (!grant.entity.active) {
    // No role bypasses this, including super_admin: a grant is not enough once the entity
    // itself is inactive.
    fieldError(res, "entityId", "This entity is not currently active.", 403);
    return;
  }

  req.session.activeEntityId = parsed.data.entityId;
  await new Promise<void>((resolve, reject) => {
    req.session.save((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });

  res.json({ user: await toSessionUser(user, req.session.activeEntityId) });
});

authRouter.post("/forgot-password", forgotLimiter, async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    fieldError(res, "email", "Enter a valid email");
    return;
  }

  if (!smtpConfigured()) {
    res.status(503).json({ error: "Email is not configured. Ask an admin to set SMTP on the CRM." });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (user?.active) {
    const previousPassword = user.password;
    const previousMustChange = user.mustChangePassword;
    const tempPassword = generateTempPassword();
    const password = await bcrypt.hash(tempPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password, mustChangePassword: true },
    });
    await invalidateUserSessions(user.id);
    const loginUrl = `${webOrigin()}/login`;
    const emailContent = buildForgotPasswordEmail({
      name: user.name,
      tempPassword,
      loginUrl,
    });
    try {
      await sendMail({
        to: user.email,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
        attachments: emailContent.attachments,
      });
    } catch {
      await prisma.user.update({
        where: { id: user.id },
        data: { password: previousPassword, mustChangePassword: previousMustChange },
      });
      res.status(503).json({ error: "Could not send email. Try again later." });
      return;
    }
  }

  res.json({ ok: true, message: FORGOT_OK });
});

authRouter.patch("/profile", requireAuth, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fieldError(res, String(issue?.path[0] ?? "name"), issue?.message ?? "Invalid input");
    return;
  }

  const actor = res.locals.user as ReturnType<typeof toPublicUser>;
  const existing = await prisma.user.findUnique({ where: { id: actor.id } });
  if (!existing || !existing.active) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const name = parsed.data.name;
  // SPEC-0001-ADD-002: kept exactly as typed (sign-in does not trim); edge whitespace is refused below.
  const newPassword = parsed.data.newPassword ?? "";
  const newPasswordConfirm = parsed.data.newPasswordConfirm ?? "";
  const currentPassword = parsed.data.currentPassword ?? "";

  if (existing.mustChangePassword && !newPassword) {
    fieldError(res, "newPassword", "Choose a new password");
    return;
  }

  if (newPassword) {
    if (hasEdgeWhitespace(newPassword)) {
      fieldError(res, "newPassword", PASSWORD_EDGE_SPACE_MESSAGE);
      return;
    }
    if (newPassword.length < 8) {
      fieldError(res, "newPassword", "Password must be at least 8 characters");
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      fieldError(res, "newPasswordConfirm", "Passwords do not match");
      return;
    }
    const currentOk = await bcrypt.compare(currentPassword, existing.password);
    if (!currentOk) {
      fieldError(res, "currentPassword", "Current password is incorrect");
      return;
    }
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data: {
      name,
      jobTitle: parsed.data.jobTitle?.trim() ?? existing.jobTitle,
      ...(newPassword
        ? { password: await bcrypt.hash(newPassword, 12), mustChangePassword: false }
        : {}),
    },
  });

  if (newPassword) {
    await invalidateUserSessions(updated.id);
    await saveSessionUser(req, res, updated.id);
  }

  res.json({ user: await toSessionUser(updated, req.session.activeEntityId) });
});
