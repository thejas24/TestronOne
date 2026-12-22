import { beforeAll } from "vitest";
import { assertDbC06TestDatabase } from "./dbGuardDbC06.js";

beforeAll(async () => {
  await assertDbC06TestDatabase();
});
