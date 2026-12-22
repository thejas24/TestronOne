import { defineConfig } from "vitest/config";

// DB-C07B preparation — exercises the new STATIC-policy authorization code entirely against
// `DBC07B-TEST-FIXTURE` (see prisma/environmentRegistry.cjs), a disposable fixed-path fixture
// under TEST_RUNS_DIR, never the real DEV-CRM-LOCAL path. DATABASE_URL/UPLOAD_ROOT are set to
// that fixture's own fixed paths by scripts/run-dbc07b-test.cjs BEFORE this config (and the
// application's `prisma` singleton) ever loads — not through the run-owned/capability-token
// lifecycle, since this is a fixed-path STATIC fixture, not a per-run disposable environment.
export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: ["security-tests/dbC07b/*.test.ts"],
    pool: "forks",
    singleFork: true,
    fileParallelism: false,
  },
});
