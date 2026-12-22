import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * DB-C04 §9 — "Ensure local development and isolated test environments cannot activate real
 * SMTP delivery or other prohibited integrations even when both flags and synthetic credential
 * configuration are present." Before this round, `smtpConfigured()` (src/lib/mailer.ts) was
 * presence-only: a feature flag plus SMTP_HOST/USER/PASS set to ANY non-empty value was enough
 * to make `sendMail()` attempt a real connection, regardless of NODE_ENV. This demonstrates the
 * fix — `NODE_ENV === "production"` is now also required — using instrumentation (checking the
 * function's own return value and, for the transport, that `nodemailer.createTransport` is
 * never even reached), never a real credential or an actual external connection attempt.
 */
describe("DB-C04 §9 — prohibited-integration refusal even with flags + synthetic credentials present", () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.resetModules();
  });

  it("smtpConfigured() returns false in a non-production environment even with full synthetic SMTP credentials set", async () => {
    process.env.NODE_ENV = "test";
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";
    process.env.REMINDERS_EMAIL_ENABLED = "true";

    vi.resetModules();
    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    expect(smtpConfigured()).toBe(false);
  });

  it("smtpConfigured() returns false with NODE_ENV unset (the project's own local-dev default), same synthetic credentials", async () => {
    delete process.env.NODE_ENV;
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    expect(smtpConfigured()).toBe(false);
  });

  it("the reminders job's own send-eligibility check (flag AND smtpConfigured AND not dry-run) is false in a non-production environment regardless of the flag", async () => {
    process.env.NODE_ENV = "test";
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";
    process.env.REMINDERS_EMAIL_ENABLED = "true";

    vi.resetModules();
    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    const enabled = process.env.REMINDERS_EMAIL_ENABLED === "true";
    const canSend = enabled && smtpConfigured() && true; // mirrors sendFollowUpReminders.ts's own `canSend` formula
    expect(canSend).toBe(false);
  });

  it("DB-C04 final evidence closure §3 — NODE_ENV=production and any caller-set flags are now IRRELEVANT: with no validated environment recorded, refuses even with synthetic credentials present", async () => {
    process.env.NODE_ENV = "production";
    process.env.EXTERNAL_DELIVERY_AUTHORIZED = "true"; // a stale/legacy flag some caller might still set
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    const { getValidatedEnvironmentId } = await import("../../src/lib/validatedEnvironment.js");
    expect(getValidatedEnvironmentId()).toBeNull(); // nothing in this test called runStartupDatabaseGate()
    expect(smtpConfigured()).toBe(false);
  });

  it("DB-C04 final evidence closure §3 — a validated environment whose registry entry does not set externalDelivery still refuses", async () => {
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    const { setValidatedEnvironmentId } = await import("../../src/lib/validatedEnvironment.js");
    const { ENVIRONMENTS } = await import("../../src/lib/environmentRegistryAccess.js");
    // Every real registered environment today — confirm none declares externalDelivery true.
    for (const env of Object.values(ENVIRONMENTS)) {
      expect(env.permissions.externalDelivery).not.toBe(true);
    }
    setValidatedEnvironmentId("A-LEGACY-ACTIVE");
    expect(smtpConfigured()).toBe(false);
  });

  it("would genuinely activate only for a validated environment whose own registry entry sets externalDelivery:true — confirms this is a real conditional gate tied to registry policy, not an always-false stub, and not reachable by any real registered environment today", async () => {
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    vi.doMock("../../src/lib/environmentRegistryAccess.js", async () => {
      const actual = await vi.importActual<typeof import("../../src/lib/environmentRegistryAccess.js")>(
        "../../src/lib/environmentRegistryAccess.js",
      );
      return {
        ...actual,
        ENVIRONMENTS: {
          ...actual.ENVIRONMENTS,
          "TEST-ONLY-SYNTHETIC-AUTHORIZED": {
            ...actual.ENVIRONMENTS["A-LEGACY-ACTIVE"],
            id: "TEST-ONLY-SYNTHETIC-AUTHORIZED",
            permissions: { ...actual.ENVIRONMENTS["A-LEGACY-ACTIVE"].permissions, externalDelivery: true },
          },
        },
      };
    });

    const { smtpConfigured } = await import("../../src/lib/mailer.js");
    const { setValidatedEnvironmentId } = await import("../../src/lib/validatedEnvironment.js");
    setValidatedEnvironmentId("TEST-ONLY-SYNTHETIC-AUTHORIZED");
    expect(smtpConfigured()).toBe(true); // proves the check is conditional on real registry policy, not hardcoded false

    vi.doUnmock("../../src/lib/environmentRegistryAccess.js");
  });

  it("DB-C04 independent-review correction (finding 6) — sendMail() itself never constructs a transport when unauthorized, even if a caller forgot to check smtpConfigured()", async () => {
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    const createTransportSpy = vi.fn();
    vi.doMock("nodemailer", () => ({
      default: { createTransport: createTransportSpy },
    }));

    const { sendMail } = await import("../../src/lib/mailer.js");
    // No setValidatedEnvironmentId() call at all in this test — exactly "authorization absent".
    await expect(
      sendMail({ to: "nobody@example-synthetic.test", subject: "s", text: "t", html: "<p>t</p>" }),
    ).rejects.toThrow(/refused \(fail-closed\)/);
    expect(createTransportSpy).not.toHaveBeenCalled();

    vi.doUnmock("nodemailer");
  });

  it("DB-C04 independent-review correction (finding 6) — sendMail() DOES construct a transport once a validated, genuinely-authorized environment is recorded (mocked transport only, no real network/email)", async () => {
    process.env.SMTP_HOST = "smtp.example-synthetic.test";
    process.env.SMTP_USER = "synthetic-user@example-synthetic.test";
    process.env.SMTP_PASS = "synthetic-password-not-real";

    vi.resetModules();
    const sendMailSpy = vi.fn().mockResolvedValue({ messageId: "synthetic" });
    const createTransportSpy = vi.fn().mockReturnValue({ sendMail: sendMailSpy });
    vi.doMock("nodemailer", () => ({
      default: { createTransport: createTransportSpy },
    }));
    vi.doMock("../../src/lib/environmentRegistryAccess.js", async () => {
      const actual = await vi.importActual<typeof import("../../src/lib/environmentRegistryAccess.js")>(
        "../../src/lib/environmentRegistryAccess.js",
      );
      return {
        ...actual,
        ENVIRONMENTS: {
          ...actual.ENVIRONMENTS,
          "TEST-ONLY-SYNTHETIC-AUTHORIZED": {
            ...actual.ENVIRONMENTS["A-LEGACY-ACTIVE"],
            id: "TEST-ONLY-SYNTHETIC-AUTHORIZED",
            permissions: { ...actual.ENVIRONMENTS["A-LEGACY-ACTIVE"].permissions, externalDelivery: true },
          },
        },
      };
    });

    const { sendMail } = await import("../../src/lib/mailer.js");
    const { setValidatedEnvironmentId } = await import("../../src/lib/validatedEnvironment.js");
    setValidatedEnvironmentId("TEST-ONLY-SYNTHETIC-AUTHORIZED");

    await sendMail({ to: "nobody@example-synthetic.test", subject: "s", text: "t", html: "<p>t</p>" });
    expect(createTransportSpy).toHaveBeenCalledTimes(1);
    expect(sendMailSpy).toHaveBeenCalledTimes(1);

    vi.doUnmock("nodemailer");
    vi.doUnmock("../../src/lib/environmentRegistryAccess.js");
  });
});
