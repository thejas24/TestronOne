/**
 * DB-C03: thin re-export + CLI wrapper. The real implementation moved to
 * `src/lib/schemaFingerprint.ts` (inside the application's `tsconfig.json` rootDir, so
 * `startupDatabaseGate.ts` can import it without a rootDir violation). This file is kept at its
 * original path purely so `create_database.sh` ("tsx prisma/sql/schemaFingerprint.ts <path>")
 * and `security-tests/dbC01/dbC01.test.ts` (`import ... from "../../prisma/sql/schemaFingerprint.js"`)
 * keep working unchanged.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildFingerprint, buildSchemaManifest, fingerprintOf, type SchemaManifestRow } from "../../src/lib/schemaFingerprint.js";

export { buildFingerprint, buildSchemaManifest, fingerprintOf };
export type { SchemaManifestRow };

async function main(): Promise<void> {
  const target = process.argv[2];
  if (!target) {
    console.error("Usage: tsx prisma/sql/schemaFingerprint.ts <absolute-path-to-sqlite> [--readonly]");
    process.exit(1);
  }
  const readOnly = process.argv[3] === "--readonly";
  const { manifest, fingerprint } = await buildFingerprint(resolve(target), { readOnly });
  console.log(JSON.stringify({ fingerprint, objectCount: manifest.length, manifest }, null, 2));
}

const isDirectlyExecuted =
  process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isDirectlyExecuted) {
  main();
}
