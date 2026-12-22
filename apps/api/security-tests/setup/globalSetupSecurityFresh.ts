import { beforeAll } from "vitest";
import { assertFreshSecurityTestDatabase } from "./dbGuardSecurityFresh.js";

beforeAll(async () => {
  await assertFreshSecurityTestDatabase();
});
