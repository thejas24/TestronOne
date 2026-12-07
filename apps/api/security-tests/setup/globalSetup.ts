import { beforeAll } from "vitest";
import { assertSecurityTestDatabase } from "./dbGuard.js";

// Runs once per test file (vitest setupFiles are loaded per file context) and before
// any test or fixture-seeding code in that file, since this file is loaded first.
beforeAll(async () => {
  await assertSecurityTestDatabase();
});
