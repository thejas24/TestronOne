import { beforeAll } from "vitest";
import { assertDbC03TestDatabase } from "./dbGuardDbC03.js";

beforeAll(async () => {
  await assertDbC03TestDatabase();
});
