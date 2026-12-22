import type { Prisma, PrismaClient } from "@prisma/client";
import { zonedYmd } from "./zonedDate.js";
import { isValidTimeZone } from "./reminderBuckets.js";

/**
 * DB-B02 — the configurable, entity-scoped numbering engine. Deliberately separate from the
 * existing flat `NumberSequence` (Lead/quotation numbering — see numberSequence.ts, left
 * unchanged by this engine) and from each business record's own immutable internal id (never
 * touched here; this engine only ever produces the human-readable business reference string).
 *
 * Four things are kept separate, per the master plan's explicit instruction:
 *   1. Immutable internal database identity        — each record's own autoincrement `id`.
 *   2. Assigned business reference                 — the formatted string this engine returns.
 *   3. Numbering configuration (format)             — `NumberingConfiguration`.
 *   4. Sequence state (the running counter)         — `NumberingSequenceState`.
 * A configuration change (prefix/padding/etc.) never touches sequence state, so an
 * already-assigned reference is never renumbered.
 *
 * DB-B-Corrections §2/§3: two further invariants are enforced here, not left to callers:
 *   - A periodic sequence's formatted reference always carries the period discriminator, so a
 *     yearly/monthly counter reset can never reproduce a previous period's reference string.
 *   - Every allocation is recorded, in the same transaction as the counter increment, in the
 *     immutable `NumberingAllocation` registry, whose own DB-level `@@unique` on
 *     (entityId, documentType, reference) is the actual proof that a reference is never issued
 *     twice — not the running counter alone, which a configuration change could otherwise defeat.
 */

export class NumberingConfigurationError extends Error {}

export type NumberingPeriodType = "none" | "year" | "month";
export type NumberingResetPolicy = "never" | "yearly" | "monthly";

/** The only periodType/resetPolicy pairings this engine accepts — see DB-B-Corrections §2. */
const VALID_PERIOD_RESET_PAIRS: Record<NumberingPeriodType, NumberingResetPolicy> = {
  none: "never",
  year: "yearly",
  month: "monthly",
};

export function assertValidPeriodResetPolicy(
  periodType: NumberingPeriodType,
  resetPolicy: NumberingResetPolicy,
): void {
  if (VALID_PERIOD_RESET_PAIRS[periodType] !== resetPolicy) {
    throw new NumberingConfigurationError(
      `periodType "${periodType}" requires resetPolicy "${VALID_PERIOD_RESET_PAIRS[periodType]}", not "${resetPolicy}" — ` +
        `a resetPolicy that does not match its periodType has no behavioural meaning and is rejected outright.`,
    );
  }
}

const MIN_PADDING = 1;
// DB-C01 §7: `currentValue`/`sequenceValue` are Prisma `Int` fields, a 32-bit signed integer on
// every connector Prisma supports (including SQLite) — not an arbitrary-width integer, and not
// bounded by what SQLite's own storage format could otherwise hold. A padding of 10 would permit
// MAX_SEQUENCE_VALUE up to 9,999,999,999, which exceeds Int32's maximum (2,147,483,647): the
// counter increment itself (an `Int` write, before this engine's own exhaustion check below ever
// runs) would then risk an uncontrolled Prisma client validation error instead of this engine's
// documented, controlled `NumberingConfigurationError`. MAX_PADDING=9 is the largest value for
// which 10^padding - 1 (999,999,999) still fits inside Int32, so every representable counter
// value for every accepted configuration is guaranteed writable before this engine's own
// MAX_SEQUENCE_VALUE check ever has to reject one.
const MAX_PADDING = 9;
const INT32_MAX = 2147483647;

function assertValidFormatBounds(params: { prefix: string; suffix: string; padding: number }): void {
  if (!Number.isInteger(params.padding) || params.padding < MIN_PADDING || params.padding > MAX_PADDING) {
    throw new NumberingConfigurationError(`padding must be an integer between ${MIN_PADDING} and ${MAX_PADDING}`);
  }
  if (params.prefix.length > 32 || params.suffix.length > 32) {
    throw new NumberingConfigurationError("prefix/suffix must each be at most 32 characters");
  }
}

type NumberingClient = Pick<PrismaClient, "numberingConfiguration" | "numberingSequenceState">;

/**
 * Entity-local period key. DB-B-Corrections §2: this MUST use the owning entity's own validated
 * timezone (`EntityConfiguration.timezone`), never `processTimezone()` — the server process's
 * timezone is an operational accident, not a business fact about when an India-entity or
 * UAE-entity period boundary falls. Fails explicitly (does not guess UTC or the process zone)
 * when periodic numbering is configured but the entity has no validated timezone on record.
 */
function periodKeyFor(periodType: NumberingPeriodType, now: Date, entityTimezone: string | null): string {
  if (periodType === "none") {
    return "";
  }
  if (!entityTimezone || !isValidTimeZone(entityTimezone)) {
    throw new NumberingConfigurationError(
      `Periodic numbering (periodType="${periodType}") requires a valid IANA timezone on the owning ` +
        `entity's EntityConfiguration — none is set. Configure EntityConfiguration.timezone before ` +
        `allocating a periodic reference; this engine does not substitute a process-default timezone.`,
    );
  }
  const { year, month } = zonedYmd(now, entityTimezone);
  if (periodType === "year") {
    return String(year);
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}

/**
 * Calendar-period semantics (documented per DB-B-Corrections §2, not implemented here): "year"
 * and "month" period types are plain Gregorian calendar periods in the entity's own timezone —
 * January 1 through December 31, or the 1st through the last day of a calendar month. This is
 * NOT a financial year: no financial-year start-month offset is applied to the period key, and
 * no financial-year reset behaviour is implemented by this engine. `EntityConfiguration.
 * financialYearStartMonth` is a separate, unrelated setting (fiscal reporting) and must not be
 * read by this engine or treated as an implicit numbering-period override. A financial-year-
 * aligned numbering period, if ever required, needs its own explicit `periodType` value and its
 * own owner approval — it is not an unapproved variant of "year".
 */

function formatReference(
  config: Pick<Prisma.NumberingConfigurationGetPayload<object>, "prefix" | "suffix" | "padding">,
  sequenceValue: number,
  periodKey: string,
): string {
  const sequencePart = String(sequenceValue).padStart(config.padding, "0");
  // DB-B-Corrections §2 (critical fix): the period discriminator is part of the formatted
  // reference itself whenever one applies, so a yearly/monthly counter reset can never produce
  // the same string as a previous period's reference (e.g. "...-0001" in 2026 vs "...-0001" in
  // 2027 would otherwise collide). Continuous numbering (periodKey === "") is unaffected — the
  // approved default formats (TE-IN-CMP-000001 etc.) are all continuous and keep their exact
  // shape.
  const periodPart = periodKey ? `${periodKey}-` : "";
  return `${config.prefix}${periodPart}${sequencePart}${config.suffix}`;
}

/**
 * Reads the single active configuration for (entityId, documentType). Throws if none exists —
 * callers must not fall back to a hardcoded default; a missing configuration is a setup gap,
 * not a value to silently guess.
 */
export async function getActiveNumberingConfiguration(
  tx: NumberingClient,
  entityId: number,
  documentType: string,
) {
  const config = await tx.numberingConfiguration.findFirst({
    where: { entityId, documentType, active: true },
  });
  if (!config) {
    throw new NumberingConfigurationError(
      `No active numbering configuration for entityId=${entityId}, documentType="${documentType}"`,
    );
  }
  return config;
}

/**
 * Inserts a new configuration version and deactivates the previous one, in the SAME
 * transaction, so the two statements always commit or roll back together — there is never a
 * moment with zero or two active configurations for the same (entityId, documentType). Pure
 * configuration: never touches `NumberingSequenceState`, so existing counters and already
 * assigned references are unaffected by a format change. Authorization (actor/role/entity
 * grant/module) is the CALLER's responsibility — this function re-checks none of it, exactly
 * like `authorizeMutation`'s own documented split of concerns; it must always be called after,
 * and inside the same `tx` as, the caller's own authorization re-check.
 *
 * DB-B-Corrections §2: rejects any periodType/resetPolicy combination other than the three valid
 * pairings (none/never, year/yearly, month/monthly) — a mismatched pair is never stored, because
 * a stored-but-meaningless resetPolicy is itself the defect this correction removes. Validates
 * padding/prefix/suffix bounds for the same reason: an invalid format must never reach storage.
 * DB-B-Corrections §3: if the previous active configuration is itself invalid (fails this
 * function's own validation), the previous configuration is NOT deactivated — the whole
 * operation throws before either statement runs, so an invalid incoming configuration can never
 * leave (entityId, documentType) with zero active configurations.
 */
type SetNumberingConfigurationClient = Pick<PrismaClient, "numberingConfiguration"> | PrismaClient;

/**
 * DB-C00 item 9: deactivating the previous configuration and creating the new version are two
 * separate SQL statements; without this, an ordinary (non-transaction-scoped) client could
 * auto-commit them independently, so a crash or error between the two could leave
 * (entityId, documentType) with zero active configurations. Mirrors
 * `saveEntityConfiguration`'s own fix in `entityConfiguration.ts`: this function OWNS the
 * transaction boundary. Given the top-level `PrismaClient` (every existing caller's pattern
 * today), it opens a real `$transaction` on that SAME client and re-invokes itself with the
 * resulting scoped client. Given an already transaction-scoped client (a caller composing this
 * into a larger transaction), it runs directly — Prisma/SQLite does not support nesting a
 * second interactive transaction inside the first.
 */
function isTopLevelPrismaClient(candidate: object): candidate is PrismaClient {
  const partial = candidate as Partial<PrismaClient>;
  return (
    typeof partial.$transaction === "function" ||
    typeof partial.$connect === "function" ||
    typeof partial.$disconnect === "function"
  );
}

export async function setNumberingConfiguration(
  tx: SetNumberingConfigurationClient,
  params: {
    entityId: number;
    documentType: string;
    prefix: string;
    suffix?: string;
    padding?: number;
    periodType?: NumberingPeriodType;
    resetPolicy?: NumberingResetPolicy;
    createdBy: number;
  },
): Promise<Prisma.NumberingConfigurationGetPayload<object>> {
  // Validate the incoming configuration BEFORE touching any existing state — an invalid
  // incoming configuration must never deactivate a valid previous one (DB-B-Corrections §3).
  const periodType = params.periodType ?? "none";
  const resetPolicy = params.resetPolicy ?? "never";
  assertValidPeriodResetPolicy(periodType, resetPolicy);
  const suffix = params.suffix ?? "";
  const padding = params.padding ?? 6;
  assertValidFormatBounds({ prefix: params.prefix, suffix, padding });

  if (isTopLevelPrismaClient(tx)) {
    return tx.$transaction((scoped) => setNumberingConfiguration(scoped, params));
  }

  const previous = await tx.numberingConfiguration.findFirst({
    where: { entityId: params.entityId, documentType: params.documentType, active: true },
  });
  if (previous) {
    await tx.numberingConfiguration.update({ where: { id: previous.id }, data: { active: false } });
  }
  return tx.numberingConfiguration.create({
    data: {
      entityId: params.entityId,
      documentType: params.documentType,
      prefix: params.prefix,
      suffix,
      padding,
      periodType,
      resetPolicy,
      version: (previous?.version ?? 0) + 1,
      active: true,
      createdBy: params.createdBy,
    },
  });
}

// Documented storage limit (DB-C01 §7): clamped to INT32_MAX even though MAX_PADDING=9 already
// keeps 10^padding - 1 under that ceiling for every currently accepted configuration — this
// clamp is the explicit, documented boundary, not merely an incidental consequence of today's
// MAX_PADDING value, so a future change to MIN_PADDING/MAX_PADDING cannot silently reintroduce
// an Int32 overflow without this line also being changed deliberately.
const MAX_SEQUENCE_VALUE = (padding: number) => Math.min(10 ** padding - 1, INT32_MAX);

/**
 * DB-B Final Closure §2: TypeScript's structural typing means a parameter typed only
 * `Prisma.TransactionClient` does NOT, by itself, reject a caller passing the top-level
 * `PrismaClient` — `PrismaClient` structurally has every member `Prisma.TransactionClient`
 * declares (plus `$connect`/`$disconnect`/`$transaction`/`$on`/`$use`/`$extends`, which
 * `Prisma.TransactionClient`'s own type omits), so it is assignable wherever a
 * `Prisma.TransactionClient` is expected; narrowing the annotation alone is cosmetic. The actual
 * enforcement is this runtime check: the object Prisma hands to a `$transaction(async (tx) => …)`
 * callback genuinely lacks `$transaction`/`$connect`/`$disconnect` as callable members (they are
 * omitted from that proxy, not merely hidden from its declared type), so their presence reliably
 * identifies the top-level client being passed directly instead of a transaction-scoped one.
 */
function assertTransactionScopedClient(tx: Prisma.TransactionClient | PrismaClient): void {
  const candidate = tx as Partial<PrismaClient>;
  if (
    typeof candidate.$transaction === "function" ||
    typeof candidate.$connect === "function" ||
    typeof candidate.$disconnect === "function"
  ) {
    throw new NumberingConfigurationError(
      "allocateNumberingReference requires a transaction-scoped client — the callback argument of " +
        "prisma.$transaction(async (tx) => { ... }), never the top-level PrismaClient directly. " +
        "Passing the top-level client would let the sequence increment and the NumberingAllocation " +
        "insert commit independently, breaking the atomic-numbering contract.",
    );
  }
}

/**
 * Allocates the next reference for (entityId, documentType), atomically. Uses a single SQL
 * `UPDATE ... SET currentValue = currentValue + 1` (via Prisma's `upsert`/`update` with
 * `increment`), the same atomic-statement pattern `reserveLeadNumbers` already uses — NOT
 * count()+1, NOT max(existing)+1, and NOT a read-then-write pair done as two separate
 * statements. MUST be called with the SAME transaction client (`tx`) the caller uses for the
 * business-record insert this reference is for: if the insert fails after this call, the
 * transaction rolls back and the allocated value (and its `NumberingAllocation` row — see
 * DB-B-Corrections §3) rolls back with it. A retry of the whole transaction (per
 * `withBoundedNumberingRetry` below) allocates fresh; it never reuses a rolled-back value.
 *
 * DB-B Final Closure §2: this is now enforced at runtime, not just documented —
 * `assertTransactionScopedClient` throws immediately if `tx` is the top-level `PrismaClient`
 * rather than a `$transaction` callback's scoped client, so a caller cannot accidentally perform
 * a non-transactional (and therefore non-atomic) allocation.
 *
 * `entityTimezone` must be the owning entity's own validated `EntityConfiguration.timezone` —
 * callers resolve and pass it explicitly (see `allocateNumberingReferenceForEntity` below for
 * the convenience wrapper that resolves it automatically); this function does not fall back to
 * a process-level timezone for periodic numbering (DB-B-Corrections §2).
 *
 * Also inserts the matching `NumberingAllocation` row, in the SAME transaction, whose DB-level
 * `@@unique(entityId, documentType, reference)` is the actual historical-uniqueness guarantee —
 * if this ever collided (it cannot under correct configuration, but a future bug in a configured
 * format could otherwise silently reissue a string), the insert throws and the whole transaction
 * (counter increment included) rolls back rather than committing a duplicate reference.
 */
export async function allocateNumberingReference(
  tx: Prisma.TransactionClient | PrismaClient,
  entityId: number,
  documentType: string,
  entityTimezone: string | null,
  now = new Date(),
): Promise<{ reference: string; sequenceValue: number; periodKey: string; configId: number }> {
  assertTransactionScopedClient(tx);
  const config = await getActiveNumberingConfiguration(tx, entityId, documentType);
  const periodKey = periodKeyFor(config.periodType as NumberingPeriodType, now, entityTimezone);

  // DB-C01 closure §4: the counter must never be incremented past the configured boundary, not
  // merely incremented-then-rejected-and-rolled-back. `updateMany`'s `WHERE currentValue < max`
  // clause makes the increment itself conditional at the database level — an exhausted (or
  // already-past-boundary) row is matched by zero rows and is therefore never written, whatever
  // the transaction's own eventual commit/rollback outcome turns out to be. This also keeps the
  // read-then-write atomic under SQLite's single-writer transaction semantics: no separate
  // read step whose result could go stale before the conditional write runs.
  const maxValue = MAX_SEQUENCE_VALUE(config.padding);
  const incremented = await tx.numberingSequenceState.updateMany({
    where: { entityId, documentType, periodKey, currentValue: { lt: maxValue } },
    data: { currentValue: { increment: 1 } },
  });

  let currentValue: number;
  if (incremented.count === 1) {
    const state = await tx.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId, documentType, periodKey } },
    });
    currentValue = state.currentValue;
  } else {
    // Either no row exists yet for this period, or one exists and is already at/over the
    // boundary (the conditional `updateMany` above matched nothing). Distinguish the two
    // without writing anything in either case.
    const existing = await tx.numberingSequenceState.findUnique({
      where: { entityId_documentType_periodKey: { entityId, documentType, periodKey } },
    });
    if (existing) {
      // DB-B-Corrections §3: sequence exhaustion is a controlled, explicit error — never a
      // silent wraparound or an un-padded overflow string that would break the fixed-width
      // reference format callers (and any downstream parsing) rely on. No counter write and no
      // NumberingAllocation row occur on this path.
      throw new NumberingConfigurationError(
        `Sequence exhausted for entityId=${entityId}, documentType="${documentType}", periodKey="${periodKey}" ` +
          `(padding ${config.padding} supports at most ${maxValue} values). ` +
          `A wider padding requires a new numbering configuration version, not a silent overflow.`,
      );
    }
    const created = await tx.numberingSequenceState.create({
      data: { entityId, documentType, periodKey, currentValue: 1 },
    });
    currentValue = created.currentValue;
  }

  const reference = formatReference(config, currentValue, periodKey);

  await tx.numberingAllocation.create({
    data: {
      entityId,
      documentType,
      periodKey,
      reference,
      sequenceValue: currentValue,
      configId: config.id,
    },
  });

  return { reference, sequenceValue: currentValue, periodKey, configId: config.id };
}

/**
 * Convenience wrapper that resolves the entity's own validated timezone from
 * `EntityConfiguration` and then calls `allocateNumberingReference`. Preferred over calling
 * `allocateNumberingReference` directly whenever the caller has not already resolved the
 * entity's timezone itself — keeps the "never substitute a process default" rule in one place.
 */
export async function allocateNumberingReferenceForEntity(
  tx: Prisma.TransactionClient | PrismaClient,
  entityId: number,
  documentType: string,
  now = new Date(),
) {
  const entityConfig = await tx.entityConfiguration.findUnique({ where: { entityId } });
  return allocateNumberingReference(tx, entityId, documentType, entityConfig?.timezone ?? null, now);
}

const RETRYABLE_PRISMA_ERROR_CODES = new Set(["P2034"]);

function isRetryableTransactionError(error: unknown): boolean {
  // DB-B-Corrections §4: P2028 ("transaction API error") is NOT treated as automatically
  // retry-safe — it can be raised after a transaction has already partially committed in some
  // drivers, and blindly retrying it risks re-running a transaction whose outcome is not yet
  // known. Only P2034 (a write-conflict Prisma guarantees was rejected before any write took
  // effect) is retried here.
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string" &&
    RETRYABLE_PRISMA_ERROR_CODES.has((error as { code: string }).code)
  );
}

/**
 * Bounded retry for the WHOLE transaction a numbering allocation is part of — never for the
 * allocation call alone. SQLite serializes writers; under real contention from genuinely
 * independent connections (not this app's own internal transaction nesting), Prisma reports a
 * write conflict (`P2034`) rather than silently queuing forever. Retrying re-runs the caller's
 * entire transaction function from scratch — including the allocation and the business-record
 * insert together — so a retried attempt can never end up with an allocated reference but no
 * inserted record, or vice versa. Not a generic blind-retry helper: it retries only this one
 * specific, known-transient error code, only up to `maxAttempts` times, and the caller's
 * transaction body must itself be side-effect-free outside the database (DB-B-Corrections §4) —
 * no external call (email, webhook) may live inside a retried transaction, or a retry would
 * repeat that external effect. Gapless numbering is not, and must never be claimed to be, a
 * statutory guarantee — only "never duplicated, never silently reused."
 */
export async function withBoundedNumberingRetry<T>(
  run: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (!isRetryableTransactionError(error) || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 10 * attempt));
    }
  }
  throw lastError;
}
