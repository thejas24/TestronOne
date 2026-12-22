import { beforeAll } from "vitest";
import { assertDbBTestDatabase } from "./dbGuardDbB.js";

beforeAll(async () => {
  await assertDbBTestDatabase();
});
