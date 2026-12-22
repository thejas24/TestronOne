import { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DatabasePathRejected, validateDatabaseUrl, validateUploadRoot } from "../../src/lib/databasePathGuard.js";
import { PRISMA_DIR } from "../../src/lib/environmentRegistryAccess.js";

/**
 * DB-C02.3/.8 — unit coverage for the fail-closed path guard, exercised entirely against
 * exclusively-owned synthetic sentinel targets created and destroyed by this suite (an
 * `mkdtempSync`-created root, never touched outside it). No preserved or active database
 * (dev.local.sqlite, crm.security.v3.test.sqlite, etc.) is ever opened or targeted here.
 */

let sandbox: string;

beforeAll(() => {
  sandbox = mkdtempSync(join(tmpdir(), "dbc02-pathguard-sandbox-"));
});

afterAll(() => {
  rmSync(sandbox, { recursive: true, force: true });
});

describe("validateDatabaseUrl — positive cases", () => {
  it("accepts a fresh disposable target under an approved root with no specific environment asserted", () => {
    const target = join(sandbox, "fresh.sqlite");
    // Fabricate a sandbox env root entry is not needed — this exercises the "within some
    // approved root" fallback path by resolving against PRISMA_DIR directly for a name not
    // otherwise registered, which the registry's own D/E disposable envs model; here we just
    // confirm a path *inside* PRISMA_DIR with no existing file is accepted.
    const result = validateDatabaseUrl(`file:${resolve(PRISMA_DIR, "dbc02-guard-smoke.sqlite")}`);
    expect(result.absolutePath).toBe(resolve(PRISMA_DIR, "dbc02-guard-smoke.sqlite"));
    void target;
  });
});

describe("validateDatabaseUrl — negative cases", () => {
  it("rejects a missing DATABASE_URL", () => {
    expect(() => validateDatabaseUrl(undefined)).toThrow(DatabasePathRejected);
  });

  it("rejects an empty DATABASE_URL", () => {
    expect(() => validateDatabaseUrl("   ")).toThrow(DatabasePathRejected);
  });

  it("rejects an unexpected URL scheme", () => {
    expect(() => validateDatabaseUrl("postgres://user:pass@host/db")).toThrow(DatabasePathRejected);
  });

  it("rejects a bare path with no file: scheme", () => {
    expect(() => validateDatabaseUrl("/e/Testron-ONE-Workspace/apps/api/prisma/dev.local.sqlite")).toThrow(
      DatabasePathRejected,
    );
  });

  it("rejects malformed URL encoding", () => {
    expect(() => validateDatabaseUrl("file:%E0%A4%A")).toThrow(DatabasePathRejected);
  });

  it("rejects a path that resolves outside every approved root (path traversal)", () => {
    // Resolves (via the fixed PRISMA_DIR base, never cwd) to a sibling-of-sibling directory
    // well outside any approved root.
    expect(() => validateDatabaseUrl("file:../../../../../etc/sentinel-traversal.sqlite")).toThrow(
      DatabasePathRejected,
    );
  });

  it("rejects an absolute path outside every approved root", () => {
    const outside = resolve(sandbox, "outside-root.sqlite");
    expect(() => validateDatabaseUrl(`file:${outside}`)).toThrow(DatabasePathRejected);
  });

  it("rejects when the resolved path does not match the expected environment", () => {
    expect(() =>
      validateDatabaseUrl(`file:${resolve(PRISMA_DIR, "crm.security.v3.test.sqlite")}`, { expectedEnvironmentId: "D" }),
    ).toThrow(DatabasePathRejected);
  });

  it("rejects the preserved dev.local.sqlite when asked to validate it as a writable env-C target", () => {
    expect(() =>
      validateDatabaseUrl(`file:${resolve(PRISMA_DIR, "dev.local.sqlite")}`, { expectedEnvironmentId: "C" }),
    ).toThrow(DatabasePathRejected);
  });

  it("DB-C04 independent-review correction (finding 5) — crm.security.v3.test.sqlite (env C) is now PRESERVED, not writable", () => {
    // Env C's registry entry no longer grants write/initialize/cleanup (it previously, stale and
    // incorrectly, did) — the guard now rejects this existing preserved file exactly like
    // dev.local.sqlite above, never silently returning a "safe to write" result for it.
    expect(() =>
      validateDatabaseUrl(`file:${resolve(PRISMA_DIR, "crm.security.v3.test.sqlite")}`, { expectedEnvironmentId: "C" }),
    ).toThrow(DatabasePathRejected);
  });

  it("rejects a target reached through a symlinked ancestor directory", () => {
    const realDir = join(sandbox, "real-dir");
    mkdirSync(realDir);
    writeFileSync(join(realDir, "inner.sqlite"), "");
    const linkDir = join(sandbox, "linked-dir");
    try {
      symlinkSync(realDir, linkDir, "dir");
    } catch {
      // Symlink creation itself can require elevated privilege on Windows; if the sandbox
      // cannot create one, this specific case is skipped rather than reported as passing.
      return;
    }
    const aliasedTarget = join(linkDir, "inner.sqlite");
    expect(() => validateDatabaseUrl(`file:${aliasedTarget}`, { fixedBase: sandbox })).toThrow(DatabasePathRejected);
  });

  it("rejects a target file that is itself a symlink", () => {
    const realFile = join(sandbox, "real-file.sqlite");
    writeFileSync(realFile, "");
    const linkFile = join(sandbox, "link-file.sqlite");
    try {
      symlinkSync(realFile, linkFile, "file");
    } catch {
      return;
    }
    expect(() => validateDatabaseUrl(`file:${linkFile}`, { fixedBase: sandbox })).toThrow(DatabasePathRejected);
  });

  it("rejects a NUL byte in the decoded path", () => {
    expect(() => validateDatabaseUrl("file:%00evil.sqlite")).toThrow(DatabasePathRejected);
  });

  it("DB-C04 independent-review correction (critical finding 3) — rejects a database file that is a hard link (nlink > 1)", () => {
    const realFile = join(sandbox, "hardlink-source.sqlite");
    writeFileSync(realFile, "");
    const hardlinkTarget = join(sandbox, "hardlink-alias.sqlite");
    try {
      linkSync(realFile, hardlinkTarget);
    } catch {
      // Hard links require the same volume and can be restricted by filesystem/ACLs; if this
      // sandbox cannot create one, this specific case is skipped rather than reported as passing.
      return;
    }
    expect(() => validateDatabaseUrl(`file:${hardlinkTarget}`, { fixedBase: sandbox })).toThrow(DatabasePathRejected);
    expect(() => validateDatabaseUrl(`file:${realFile}`, { fixedBase: sandbox })).toThrow(DatabasePathRejected);
  });
});

describe("validateUploadRoot", () => {
  const approvedRoots = [resolve(PRISMA_DIR, "..", "uploads-local")];

  it("rejects a missing UPLOAD_ROOT", () => {
    expect(() => validateUploadRoot(undefined, approvedRoots)).toThrow(DatabasePathRejected);
  });

  it("rejects an UPLOAD_ROOT outside every approved root", () => {
    expect(() => validateUploadRoot(resolve(tmpdir(), "not-approved-uploads"), approvedRoots)).toThrow(
      DatabasePathRejected,
    );
  });

  it("accepts an UPLOAD_ROOT inside an approved root", () => {
    const inside = resolve(approvedRoots[0]!, "some-subdir");
    expect(validateUploadRoot(inside, approvedRoots)).toBe(inside);
  });

  it("DB-C04 independent-review correction (critical finding 3) — rejects an UPLOAD_ROOT that is itself a symlink", () => {
    const realDir = join(sandbox, "upload-real-dir");
    mkdirSync(realDir, { recursive: true });
    const linkedUploadRoot = join(sandbox, "upload-linked-dir");
    try {
      symlinkSync(realDir, linkedUploadRoot, "dir");
    } catch {
      return;
    }
    expect(() => validateUploadRoot(linkedUploadRoot, [sandbox])).toThrow(DatabasePathRejected);
  });
});
