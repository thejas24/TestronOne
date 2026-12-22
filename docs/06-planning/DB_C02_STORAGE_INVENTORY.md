# DB-C02.1 — Complete Storage Inventory

Captured 2026-12-13, against workspace HEAD `cd347750e2208dffef63be7d69dc22561fa215ac`
(nothing staged, nothing committed). Produced by direct filesystem inspection
(`find`, `ls -la`, `sha256sum`) and by reading the scripts/configs that open each
file — no database was opened through a writable Prisma connection to produce this
inventory, and no file listed below was created, deleted, moved, checkpointed or
vacuumed to produce it.

## Classification key

1. **Preserved historical** — superseded, kept for the record only.
2. **Preserved verification evidence** — an accepted test-suite's reference/fixture
   database, not routinely rewritten.
3. **Active legacy environment** — currently in live use by the running dev app or
   the currently-wired test suite.
4. **Authorized run-owned disposable storage** — recreated by its own script/config
   on every run; safe to regenerate, not safe to assume absent.
5. **Unknown or unauthorized** — present on disk, not traceable to any current
   script or config. Protected until positively identified; not deleted.

## Database files (`apps/api/prisma/`)

| File | Size | Last modified | Referenced by | Class | SHA-256 |
|---|---|---|---|---|---|
| `dev.local.sqlite` | 348,160 B | 2026-12-11 10:55 | `apps/api/.env` (`DATABASE_URL`), the running `dev-api` server | **3 — Active legacy environment** | `eeaf0807f0bca1cb9a02e52da76a888c40a4254da8c8858f28c946802c17e92b` |
| `dev.local.sqlite-wal` | 4,124,152 B | 2026-12-12 11:06 | WAL sidecar of the above — **not yet checkpointed into the main file** | **3** (sidecar of above) | `b96e92bbd1eb0279720a6c9a2eb632f61d19b21a19ac8ff084d1488f6f2e7bec` |
| `dev.local.sqlite-shm` | 32,768 B | 2026-12-12 09:06 | shared-memory sidecar of the above | **3** (sidecar of above) | `0118272ebb5bcb7b64804aa441b64082bb63ffde68f8b4e01fc5fee4f952b085` |
| `crm.security.v3.test.sqlite` | 712,704 B | 2026-12-12 19:19 | `apps/api/vitest.security.config.ts` (`SECURITY_TEST_DB_PATH`) — current security-suite fixture database; **also the P0-R06-affected file** | **2/3 — Preserved verification evidence / currently wired** | `f55860c5ff6b100108507a3649144abbc2e1ee111a03805124fc858fee62acd9` |
| `crm.security.v2.test.sqlite` | 1,085,440 B | 2026-12-12 17:06 | superseded; explicitly denied in `security-tests/setup/dbGuard.ts` | **1 — Preserved historical** | `372b80ef6eb3ab9af975579b02f1be74a8d480ebc06b277ea2057157881fdd72` |
| `crm.security.test.sqlite` | 1,458,176 B | 2026-12-12 14:10 | superseded; explicitly denied in `dbGuard.ts` | **1 — Preserved historical** | `a766396a958247a9c8206692da5187a7a5bc64b3f945d0de92bee0b7aa645742` |
| `security.test.sqlite` | 5,279,744 B | 2026-12-12 11:46 | pre-CRM-P0-DB test database; explicitly denied in `dbGuard.ts` | **1 — Preserved historical** | `25bd5769050c6923cd5d24f94e7f1eb4d7bb0591a3eb64a82f0ec492c871a50e` |
| `crm.security.db-b.test.sqlite` | 507,904 B | 2026-12-12 23:19 | `apps/api/vitest.dbb.config.ts` (`DB_B_TEST_DB_PATH`); recreated by `scripts/recreate-db-b-test-database.cjs` | **4 — Authorized run-owned disposable** | not captured (disposable; recreated per run) |
| `crm.security.db-c00.test.sqlite` | 507,904 B | 2026-12-12 23:19 | `apps/api/vitest.dbc00.config.ts`; recreated by `scripts/recreate-db-c00-test-database.cjs` | **4** | not captured (disposable) |
| `crm.security.db-c01.test.sqlite` | 507,904 B | 2026-12-12 23:19 | `apps/api/vitest.dbc01.config.ts`; recreated by `scripts/recreate-db-c01-test-database.cjs` | **4** | not captured (disposable) |

**No nested `prisma/prisma` path exists.** Only one `prisma` directory was found in
the whole workspace (`apps/api/prisma`); the DB-C02.1 concern about an "accidentally
nested prisma/prisma database path" does not apply today, but the environment
registry (DB-C02.2) and path validation (DB-C02.3) must still guard against one
being introduced later.

## Backups (`backups/local-dev/`)

| File | Size | Class | SHA-256 |
|---|---|---|---|
| `dev.local.sqlite.bak-20261208` | 290,816 B | **1 — Preserved historical** (explicit backup, predates WAL growth) | `73999439743da1a6ce46d1587e45657c6183b26e60b7892db0ca4ce139fad19f` |
| `dev.local.sqlite.bak-20261208.sha256` | 114 B | sidecar checksum record | matches the backup file above — reconfirmed identical this round |

## Upload directories

| Path | Class | Notes |
|---|---|---|
| `apps/api/uploads-local` | **3 — Active legacy environment** | real dev upload storage (`apps/api/.env`'s `UPLOAD_ROOT=./uploads-local`), git-ignored |
| `<tmpdir>/testron-security-test-uploads` | **4 — Authorized run-owned disposable** | `vitest.security.config.ts`'s `UPLOAD_ROOT`; recreated per run |
| `<tmpdir>/testron-upload-tests` | **4** | `vitest.config.ts`'s `UPLOAD_ROOT` (frontend/general test config) |
| `<tmpdir>/testron-db-b-test-uploads` | **4** | `vitest.dbb.config.ts`'s `UPLOAD_ROOT` |
| `<tmpdir>/testron-db-c00-test-uploads` | **4** | `vitest.dbc00.config.ts`'s `UPLOAD_ROOT` |
| `<tmpdir>/testron-db-c01-test-uploads` | **4** | `vitest.dbc01.config.ts`'s `UPLOAD_ROOT` |
| `<tmpdir>/testron-debug-uploads` | **5 — Unknown/unauthorized** | present on disk; **not referenced by any script, config, or `.env` found in this workspace**. Left untouched; flagged for owner identification. Do not treat as disposable merely because of its name. |

`<tmpdir>` is the OS temp directory (`node:os`'s `tmpdir()`); on this machine it
resolves under `C:\Users\User Pc\AppData\Local\Temp`. This is itself a finding for
DB-C02.2/.3: every current script computes this path independently via `join(tmpdir(), "...")` rather than from one shared registry.

## WAL / SHM / rollback journals

Only `dev.local.sqlite` currently has WAL/SHM sidecars (table above). No `-journal`
file was found anywhere in the workspace. No sidecar exists for any `crm.security.*`
file at this moment (their last-used connections closed cleanly).

## Other evidence/log artifacts (not databases — noted, not classified)

`<tmpdir>` also holds prior sessions' `testron-*.log` files and four prior evidence
`.zip` packages (`Testron-ONE-FE-DS-2B-Component-Review.zip`,
`...-2C-Interface-Review.zip`, `...-3-Closure.zip`, `...-3-Dashboard-Review.zip`).
These are not database or upload storage and are out of DB-C02.1's scope; left
untouched.

## Reconciling "recreation scripts were exercised" vs. "no database was deleted or reset"

`scripts/recreate-db-b-test-database.cjs`, `recreate-db-c00-test-database.cjs`, and
`recreate-db-c01-test-database.cjs` only ever target their own class-4 disposable
files above (`crm.security.db-b/c00/c01.test.sqlite`) — confirmed by reading each
script's hardcoded output path, which matches the corresponding `vitest.dbX.config.ts`
constant. "Recreation scripts were exercised" in the prior round's report is
therefore consistent with "no *existing* [class 1/2/3] database file was deleted or
reset": the scripts recreate only run-owned fixture files that exist precisely so
they can be thrown away and rebuilt, not any preserved or active file. This reconciles
the two statements; it is not a contradiction.

## Checksum re-confirmation

`dev.local.sqlite` and `crm.security.v3.test.sqlite` hashes recorded above are
**identical** to the values most recently recorded in `SESSION_HANDOVER.md`
("DB-C01 Outstanding Closure" entry), confirming neither was modified between that
round and this inventory. The `dev.local.sqlite.bak-20261208` hash matches its own
recorded `.sha256` sidecar.

**Caveat:** `dev.local.sqlite` currently has an un-checkpointed WAL file (4.1 MB).
Hashing the three files independently captures today's on-disk state but is not a
substitute for a full `PRAGMA wal_checkpoint` reconciliation — which this inventory
deliberately does not perform, since that would write to a preserved file. Any
future checksum comparison against today's baseline must hash all three files
(`.sqlite`, `-wal`, `-shm`) together, not the main file alone.
