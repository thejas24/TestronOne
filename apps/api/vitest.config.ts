import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: [
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
      "../../packages/shared/tests/**/*.test.ts",
      "security-tests/dbC02/**/*.test.ts",
    ],
    pool: "forks",
    // Keeps storeQuoteUpload out of the real uploads/ tree.
    env: { UPLOAD_ROOT: join(tmpdir(), "testron-upload-tests") },
  },
});
