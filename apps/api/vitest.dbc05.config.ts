import { defineConfig } from "vitest/config";

// DB-C05 — configuration-initializer tests. Each test creates and owns its own disposable
// run-owned environment directly (createRunOwnedEnvironment/initializeRunDatabase, the same
// self-contained pattern dbC04IndependentReviewCorrections.test.ts already uses), so no shared
// orchestrator-provided DATABASE_URL/UPLOAD_ROOT is required and no separate setup file is
// needed. singleFork + fileParallelism:false for the same reason DB-C03's own config now states
// explicitly: several of these tests mutate process.env.DATABASE_URL/RUN_CAPABILITY_TOKEN for
// the duration of a single assertion, which must never interleave with another file's test.
export default defineConfig({
  test: {
    environment: "node",
    include: ["security-tests/dbC05/*.test.ts"],
    pool: "forks",
    singleFork: true,
    fileParallelism: false,
  },
});
