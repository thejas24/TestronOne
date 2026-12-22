import { beforeAll } from "vitest";
import { assertDbC00TestDatabase } from "./dbGuardDbC00.js";

beforeAll(async () => {
  await assertDbC00TestDatabase();
});
