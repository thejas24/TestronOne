/**
 * DB-C04 final evidence closure §3 — in-process record of the environment id that
 * `runStartupDatabaseGate()` (src/lib/startupDatabaseGate.ts) actually validated this process
 * against. This is deliberately the ONLY way a module elsewhere in the application (e.g.
 * src/lib/mailer.ts) may learn "which registered environment is this process running as" —
 * never a second, independently caller-settable environment variable. Nothing sets this except
 * index.ts, and only after runStartupDatabaseGate() has already succeeded; it is never read
 * before that point, and nothing resets it mid-process.
 */
let validatedEnvironmentId: string | null = null;

export function setValidatedEnvironmentId(environmentId: string): void {
  validatedEnvironmentId = environmentId;
}

export function getValidatedEnvironmentId(): string | null {
  return validatedEnvironmentId;
}
