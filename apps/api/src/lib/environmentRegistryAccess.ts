import { createRequire } from "node:module";
import { resolve } from "node:path";

/**
 * DB-C02.2's environment registry (`apps/api/prisma/environmentRegistry.cjs`) is plain
 * CommonJS, outside `src/`'s rootDir, so it is loaded here via `createRequire` rather than
 * a static import — this is the one place that bridges it into TypeScript; every other
 * module imports it from here, not from the `.cjs` file directly, so there is still exactly
 * one source of truth and exactly one bridge.
 */
const requireFromHere = createRequire(import.meta.url);
const registryPath = resolve(import.meta.dirname, "..", "..", "prisma", "environmentRegistry.cjs");

export interface EnvironmentPermissions {
  initialize: boolean;
  read: boolean;
  write: boolean;
  cleanup: boolean;
  /**
   * DB-C04 final evidence closure §3 — whether this registered environment is authorized to
   * perform real external delivery (SMTP, or any future external integration). Deliberately
   * omitted (undefined, treated as false) on every environment defined today, including "G"
   * ("Future production environment", itself still explicitly unauthorized) — no environment
   * currently sets this true, so no ordinary env var can ever make `mailer.ts` send real mail;
   * only a future, separately owner-authorized registry entry could set it, and only a process
   * that `runStartupDatabaseGate()` actually validated against that entry would benefit from it.
   */
  externalDelivery?: boolean;
}

export interface EnvironmentDefinition {
  id: string;
  label: string;
  purpose: string;
  databasePaths: string[];
  databaseRoot: string | null;
  uploadPaths: string[];
  permissions: EnvironmentPermissions;
  schemaIdentitySource: string | null;
  status: string;
  /**
   * DB-C04 final architecture resolution — "STATIC" (default, omitted on every pre-existing
   * environment) is the original fixed, exact-path registry model unchanged. "RUN_SCOPED" is
   * reserved exclusively for an environment whose authorization is instead established by
   * `testRunEnvironment.ts`'s run-ownership mechanism (OWNER.json marker under TEST_RUNS_DIR),
   * never by a fixed `databasePaths` entry. See environmentRegistry.cjs's own comment on "H-RUNSCOPED".
   */
  policyType?: "STATIC" | "RUN_SCOPED";
  /** Only meaningful when policyType is "RUN_SCOPED": the one suite name authorized to use this environment. */
  requiredSuite?: string;
  /**
   * DB-C07B preparation — per-operation authorization for a STATIC-policy environment, read by
   * `staticEnvironmentAuthorization.ts`. Deliberately independent of `permissions` and of every
   * other operation's own flag: an environment with `operations.startup: true` is NOT thereby
   * authorized for `configInit` or `administratorProvisioning`, and vice versa. Omitted (every
   * flag treated as `false`) on every environment that does not use this mechanism.
   */
  operations?: {
    schemaCreate?: boolean;
    configInit?: boolean;
    administratorProvisioning?: boolean;
    startup?: boolean;
    readOnly?: boolean;
    backup?: boolean;
  };
}

interface RegistryModule {
  PRISMA_DIR: string;
  API_DIR: string;
  TEST_RUNS_DIR: string;
  ENVIRONMENTS: Record<string, EnvironmentDefinition>;
  allKnownDatabasePaths: () => string[];
  protectedDatabasePaths: () => string[];
  findEnvironmentForPath: (absolutePath: string) => EnvironmentDefinition | null;
}

const registry = requireFromHere(registryPath) as RegistryModule;

export const PRISMA_DIR = registry.PRISMA_DIR;
export const API_DIR = registry.API_DIR;
export const TEST_RUNS_DIR = registry.TEST_RUNS_DIR;
export const ENVIRONMENTS = registry.ENVIRONMENTS;
export const allKnownDatabasePaths = registry.allKnownDatabasePaths;
export const protectedDatabasePaths = registry.protectedDatabasePaths;
export const findEnvironmentForPath = registry.findEnvironmentForPath;
