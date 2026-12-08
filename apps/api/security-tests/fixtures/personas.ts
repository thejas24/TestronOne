/**
 * Synthetic personas for Sprint 0.2A entity-isolation testing.
 * All credentials are fixed, known, fixture-only values for an isolated local test
 * database (security.test.sqlite) — never real, never used against dev.local.sqlite
 * or production. Intentionally committed as known test data for deterministic,
 * reproducible test runs (per Sprint 0.2A instruction 6).
 */

export const TEST_PASSWORD = "Security-Test-Only-2026!";

export type PersonaKey =
  | "superAdmin"
  | "secondSuperAdmin"
  | "adminUae"
  | "adminIndia"
  | "raceAdmin"
  | "salesUae"
  | "salesIndia"
  | "noAccess"
  | "revoked"
  | "inactive";

export type PersonaSpec = {
  key: PersonaKey;
  email: string;
  name: string;
  role: "super_admin" | "admin" | "sales";
  entityCodes: Array<"uae" | "india">;
  active: boolean;
};

export const PERSONAS: PersonaSpec[] = [
  { key: "superAdmin", email: "super-admin@security-test.invalid", name: "T-SUPER", role: "super_admin", entityCodes: ["uae", "india"], active: true },
  { key: "secondSuperAdmin", email: "super-admin-2@security-test.invalid", name: "T-SUPER-2", role: "super_admin", entityCodes: ["uae", "india"], active: true },
  { key: "adminUae", email: "admin-uae@security-test.invalid", name: "T-ADMIN-UAE", role: "admin", entityCodes: ["uae"], active: true },
  { key: "adminIndia", email: "admin-india@security-test.invalid", name: "T-ADMIN-IN", role: "admin", entityCodes: ["india"], active: true },
  { key: "raceAdmin", email: "race-admin@security-test.invalid", name: "T-RACE-ADMIN", role: "admin", entityCodes: ["uae"], active: true },
  { key: "salesUae", email: "sales-uae@security-test.invalid", name: "T-SALES-UAE", role: "sales", entityCodes: ["uae"], active: true },
  { key: "salesIndia", email: "sales-india@security-test.invalid", name: "T-SALES-IN", role: "sales", entityCodes: ["india"], active: true },
  { key: "noAccess", email: "no-access@security-test.invalid", name: "T-NOACCESS", role: "sales", entityCodes: [], active: true },
  { key: "revoked", email: "revoked@security-test.invalid", name: "T-REVOKED", role: "sales", entityCodes: ["uae"], active: true },
  { key: "inactive", email: "inactive@security-test.invalid", name: "T-INACTIVE", role: "sales", entityCodes: ["uae"], active: false },
];
