import { beforeAll } from "vitest";
import { assertDbC01TestDatabase } from "./dbGuardDbC01.js";

beforeAll(async () => {
  await assertDbC01TestDatabase();
});
