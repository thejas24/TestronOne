import { defineConfig } from "vitest/config";

// DB-C04 — the lifecycle manager's own verification suite. Unlike every other suite's config,
// this one does NOT set a fixed DATABASE_URL/UPLOAD_ROOT: every test creates and destroys its
// own run-owned environment via scripts/lib/runOwnedEnvironment.cjs, so there is no single
// fixed target to guard at a global setup level the way dbGuardDbC01.ts/dbGuardDbC03.ts do for
// their fixed-name fixtures.
export default defineConfig({
  test: {
    environment: "node",
    include: ["security-tests/dbC04/*.test.ts"],
    pool: "forks",
    singleFork: true,
    testTimeout: 15000,
    env: {
      NODE_ENV: "test",
    },
  },
});
