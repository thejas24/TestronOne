#!/usr/bin/env bash
# DB-C01 §4: THE single, authoritative fresh-creation workflow for a BRAND-NEW, empty target
# database. This is initial creation, NOT migration — it must never be pointed at an existing
# database with real or fixture data in it, and it refuses to run if the target already exists.
#
# Supersedes the former two-step CRM-P0-DB (DB-A) workflow (`prisma db push` followed by a
# separately-applied custom-constraints file) as a competing, undocumented initialization path.
# `prisma db push` is still used elsewhere to help GENERATE prisma/sql/initial_create.sql itself
# (see generate_initial_create_sql.sh/assemble_initial_create_sql.sh — actually only
# `prisma migrate diff` is used there, never `db push`) but it is never how a real target
# database is created — this script applies ONE reviewed, version-controlled SQL file directly.
#
# Usage (run from apps/api, or from anywhere — paths are resolved relative to this script):
#   bash prisma/sql/create_database.sh /absolute/path/to/new.sqlite        # create + accept
#   bash prisma/sql/create_database.sh --verify-only /absolute/path/to/existing.sqlite
#       (DB-C01 closure §3.3: re-run ONLY the acceptance gate — integrity/FK/required-objects/
#       schema-identity — against an already-existing database, without creating anything. Used
#       to demonstrate the real gate actually rejects a tampered/drifted database; also reusable
#       by a future connection-startup check, DB-C03, without a second competing implementation.)
#
# What creation does, in order, failing closed at every step:
#   1. Canonicalizes and validates the target path (must be absolute, a direct child of
#      apps/api/prisma, not an existing file, not one of the explicitly denied names).
#   2. Applies prisma/sql/initial_create.sql (the single authoritative definition: every
#      Prisma-native table/index/FK plus every custom constraint/trigger) via the local
#      `sqlite3` CLI in one `.read` pass.
#   3. Runs the acceptance gate (run_acceptance_checks, below) and TREATS ANY FAILURE AS A HARD
#      ERROR (exit 1, target file removed) — these are acceptance gates, not diagnostics.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
PRISMA_DIR="$API_DIR/prisma"
INITIAL_SQL="$SCRIPT_DIR/initial_create.sql"
ENV_REGISTRY="$PRISMA_DIR/environmentRegistry.cjs"

fail() { echo "REFUSED: $*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "node CLI not found on PATH (needed for the environment registry)."
[ -f "$ENV_REGISTRY" ] || fail "$ENV_REGISTRY not found — DB-C02.2's environment registry is missing."
command -v sqlite3 >/dev/null 2>&1 || fail "sqlite3 CLI not found on PATH."

[ -f "$INITIAL_SQL" ] || fail "$INITIAL_SQL not found — run generate_initial_create_sql.sh first and commit its output."

# The sqlite3 CLI here runs as a native Windows process even under Git Bash; a POSIX-style path
# (e.g. /e/...) embedded inside a single dot-command argument string is not auto-translated the
# way a bare command-line argument is, so it must be converted to a genuine Windows-drive path
# first — same pattern already used by scripts/run-fresh-security-test.cjs for DATABASE_URL.
to_win_path() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi
}
WIN_INITIAL_SQL="$(to_win_path "$INITIAL_SQL")"

# Normalizes a path string for comparison only: backslash -> forward-slash, then lowercase.
# Needed because Git Bash's own `pwd`/`cygpath -m` output and Node's native Windows
# `path.resolve` output can differ in slash style even once both are drive-letter form.
normalize_for_compare() {
  printf '%s' "$1" | tr '\\' '/' | tr 'A-Z' 'a-z'
}

# DB-C02.2: the preserved/protected-database denylist is no longer hardcoded here — it is
# read from the single environment registry so Bash and Node/TS never carry two competing
# lists. Compared as normalized, drive-letter-form absolute paths — not a suffix or substring
# match, for the same reason the old per-filename check wasn't one.
is_protected_path() {
  local candidate_norm
  candidate_norm="$(normalize_for_compare "$(to_win_path "$1")")"
  local protected
  while IFS= read -r protected; do
    [ -n "$protected" ] || continue
    if [ "$candidate_norm" = "$(normalize_for_compare "$protected")" ]; then
      return 0
    fi
  done < <(node "$ENV_REGISTRY" protected-paths)
  return 1
}

# DB-C07B checkpoint correction — a NARROW, explicit exception to is_protected_path(), never a
# replacement for it: a path the registry lists under `createOnlyAuthorizedPaths()`
# (`diskSchemaCreateAuthorized: true` on that one environment's entry) is eligible for INITIAL
# SCHEMA CREATION ONLY here, decoupled entirely from `permissions.cleanup`/`permissions.write`.
# Every other refusal in this script — target must not already exist, must be a direct child of
# PRISMA_DIR, the acceptance gate after creation — is completely unchanged and still applies in
# full; this only ever widens "may this one invocation create a brand-new, empty, authoritative
# database here," never "may this script clean up, overwrite, or delete anything here."
is_create_authorized() {
  local candidate_norm
  candidate_norm="$(normalize_for_compare "$(to_win_path "$1")")"
  local authorized
  while IFS= read -r authorized; do
    [ -n "$authorized" ] || continue
    if [ "$candidate_norm" = "$(normalize_for_compare "$authorized")" ]; then
      return 0
    fi
  done < <(node "$ENV_REGISTRY" create-only-paths)
  return 1
}

# DB-C01 closure §3.3: the actual initialization acceptance gate. Runs EVERY gate against an
# already-existing SQLite file at $1 — integrity/FK, every required custom index/trigger, and a
# schema-identity check against an INDEPENDENTLY built reference database (never the same file
# being verified). Returns nonzero (via `fail`, which exits) on the first failure. Shared by both
# the fresh-creation path below and `--verify-only` (used for demonstration/testing and reusable
# by a future connection-startup check).
run_acceptance_checks() {
  local TARGET="$1"
  # DB-C07B checkpoint round 2, item C — when the caller passes "readonly" as $2 (only
  # --verify-only does, below), every query against $TARGET itself opens via the sqlite3 CLI's
  # own `-readonly` flag: a genuinely read-only connection at the OS/SQLite level, not merely an
  # ordinary read-write connection that happens not to issue a write. The create path's call
  # against its own disposable, not-yet-published staging candidate is unaffected (still plain
  # `sqlite3`), since genuine read-only access is specifically what the real, already-live target
  # needs during verification, not a staging file about to be published anyway.
  local SQLITE_RO=()
  [ "${2:-}" = "readonly" ] && SQLITE_RO=(-readonly)

  local INTEGRITY
  INTEGRITY="$(sqlite3 "${SQLITE_RO[@]}" "$TARGET" 'PRAGMA integrity_check;')"
  [ "$INTEGRITY" = "ok" ] || fail "integrity_check did not return 'ok' (got: $INTEGRITY)."

  local FK_VIOLATIONS
  FK_VIOLATIONS="$(sqlite3 "${SQLITE_RO[@]}" "$TARGET" 'PRAGMA foreign_key_check;')"
  [ -z "$FK_VIOLATIONS" ] || fail "foreign_key_check found violations: $FK_VIOLATIONS"

  local required_index
  for required_index in \
    "CompanyAddress_companyId_purpose_default_unique" \
    "CompanyContact_companyId_primary_unique" \
    "NumberingConfiguration_entity_docType_active_unique" \
    "MasterList_global_category_code_unique" \
    "Quote_one_open_per_lead" \
    "QuoteRevision_one_open_per_quote"; do
    sqlite3 "${SQLITE_RO[@]}" "$TARGET" "SELECT name FROM sqlite_master WHERE type='index' AND name='$required_index';" | grep -q "$required_index" \
      || fail "required custom index '$required_index' is missing."
  done

  local required_trigger
  for required_trigger in \
    "Company_reject_self_parent_insert" \
    "Company_reject_self_parent_update" \
    "NumberingAllocation_reject_update" \
    "NumberingAllocation_reject_delete" \
    "NumberingAllocation_reject_replace" \
    "PermissionAuditLog_reject_update" \
    "PermissionAuditLog_reject_delete" \
    "PermissionAuditLog_reject_replace" \
    "PermissionAuditLog_check_values" \
    "RequirementVersion_reject_update" \
    "RequirementVersion_reject_delete" \
    "RequirementVersion_reject_replace" \
    "RequirementVersion_check_values" \
    "Quote_check_values_insert" \
    "Quote_check_values_update" \
    "Quote_identity_immutable" \
    "Quote_cancelled_final" \
    "Quote_reject_delete" \
    "QuoteRevision_insert_draft" \
    "QuoteRevision_status_flow" \
    "QuoteRevision_requirement_same_lead" \
    "QuoteRevision_issued_frozen" \
    "QuoteRevision_discarded_final" \
    "QuoteRevision_reject_delete" \
    "QuoteLine_reject_update" \
    "QuoteLine_reject_delete" \
    "QuoteLine_reject_replace" \
    "QuoteEvent_reject_update" \
    "QuoteEvent_reject_delete" \
    "QuoteEvent_reject_replace" \
    "QuoteMasterVersion_reject_update" \
    "QuoteMasterVersion_reject_delete" \
    "QuoteMasterVersion_reject_replace" \
    "QuoteMasterVersion_check_values" \
    "LeadDocument_quotation_insert_check" \
    "LeadDocument_quotation_reject_update" \
    "LeadDocument_quotation_reject_delete" \
    "ProductCostAudit_reject_update" \
    "ProductCostAudit_reject_delete" \
    "ProductCostAudit_reject_replace" \
    "QuoteRevisionCosting_insert_check" \
    "QuoteRevisionCosting_reject_update" \
    "QuoteRevisionCosting_delete_check" \
    "ProductFieldDefinition_reject_delete" \
    "ProductFieldDefinition_key_fixed" \
    "MachineModel_reject_delete" \
    "MachineModel_entity_fixed" \
    "MachineModelLine_entity_insert" \
    "MachineModelLine_entity_update" \
    "MachineModelAudit_reject_update" \
    "MachineModelAudit_reject_delete" \
    "MachineModelAudit_reject_replace" \
    "ExchangeRate_reject_delete" \
    "ExchangeRate_key_fixed" \
    "ExchangeRateAudit_reject_update" \
    "ExchangeRateAudit_reject_delete" \
    "ExchangeRateAudit_reject_replace" \
    "ExchangeRateAudit_matches_rate"; do
    sqlite3 "${SQLITE_RO[@]}" "$TARGET" "SELECT name FROM sqlite_master WHERE type='trigger' AND name='$required_trigger';" | grep -q "$required_trigger" \
      || fail "required trigger '$required_trigger' is missing."
  done

  # DB-C01 closure §3.3: schema-identity check. The expected fingerprint must NOT be computed
  # from the very database being verified (that would only prove self-consistency, never that it
  # matches the authoritative definition) — it is computed from an INDEPENDENT reference
  # database, built fresh in its own exclusively-owned temporary directory directly from the same
  # reviewed initial_create.sql, then compared against the target's own fingerprint.
  local LOCAL_TSX="$API_DIR/node_modules/.bin/tsx"
  [ -x "$LOCAL_TSX" ] || LOCAL_TSX="$API_DIR/../../node_modules/.bin/tsx"
  [ -x "$LOCAL_TSX" ] || fail "local tsx CLI not found — cannot run the schema-identity acceptance gate."
  local FINGERPRINT_SCRIPT="$SCRIPT_DIR/schemaFingerprint.ts"

  local REFERENCE_DIR
  REFERENCE_DIR="$(mktemp -d "${TMPDIR:-$PRISMA_DIR}/dbc01-reference.XXXXXXXX")"
  local REFERENCE_DB="$REFERENCE_DIR/reference.sqlite"
  local WIN_REFERENCE_DB
  WIN_REFERENCE_DB="$(to_win_path "$REFERENCE_DB")"
  if ! sqlite3 -bail "$WIN_REFERENCE_DB" "PRAGMA foreign_keys = ON;" ".read $WIN_INITIAL_SQL"; then
    rm -rf "$REFERENCE_DIR"
    fail "could not build the independent reference database for the schema-identity check."
  fi

  local TARGET_RO_FLAG=""
  [ "${2:-}" = "readonly" ] && TARGET_RO_FLAG="--readonly"
  local TARGET_FINGERPRINT EXPECTED_FINGERPRINT
  TARGET_FINGERPRINT="$("$LOCAL_TSX" "$FINGERPRINT_SCRIPT" "$TARGET" $TARGET_RO_FLAG | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>console.log(JSON.parse(d).fingerprint))')" || true
  EXPECTED_FINGERPRINT="$("$LOCAL_TSX" "$FINGERPRINT_SCRIPT" "$REFERENCE_DB" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>console.log(JSON.parse(d).fingerprint))')" || true
  rm -rf "$REFERENCE_DIR"

  [ -n "$TARGET_FINGERPRINT" ] || fail "could not compute the target database's schema fingerprint."
  [ -n "$EXPECTED_FINGERPRINT" ] || fail "could not compute the independent reference schema fingerprint."
  [ "$TARGET_FINGERPRINT" = "$EXPECTED_FINGERPRINT" ] \
    || fail "schema-identity mismatch: target fingerprint ($TARGET_FINGERPRINT) does not match the independently-established expected fingerprint ($EXPECTED_FINGERPRINT) built from initial_create.sql."

  echo "integrity_check: ok"
  echo "foreign_key_check: no violations"
  echo "required custom constraints: present"
  echo "schema identity: verified against independent reference ($TARGET_FINGERPRINT)"
}

if [ "${1:-}" = "--verify-only" ]; then
  VERIFY_RAW="${2:-}"
  [ -n "$VERIFY_RAW" ] || fail "Usage: create_database.sh --verify-only /absolute/path/to/existing.sqlite"
  [ -f "$VERIFY_RAW" ] || fail "'$VERIFY_RAW' does not exist."
  # Existing targets require explicit readOnly authority, never a creation grant.
  # Require both a successful registry process and its exact affirmative response.
  VERIFY_TARGET="$(to_win_path "$VERIFY_RAW")" || fail "cannot resolve verification target."
  VERIFY_AUTH="$(node "$ENV_REGISTRY" authorize-verification "$VERIFY_TARGET")" \
    || fail "read-only verification is not authorized."
  [ "$VERIFY_AUTH" = "AUTHORIZED_READ_ONLY" ] || fail "invalid verification authorization response."
  echo "Verify-only: re-running the acceptance gate against $VERIFY_RAW ..."
  run_acceptance_checks "$VERIFY_TARGET" readonly
  echo "ACCEPTED (verify-only): $VERIFY_RAW"
  exit 0
fi

RAW_TARGET="${1:-}"
[ -n "$RAW_TARGET" ] || fail "Usage: create_database.sh /absolute/path/to/new.sqlite"

case "$RAW_TARGET" in
  /*|[A-Za-z]:/*|[A-Za-z]:\\*) : ;; # looks absolute (POSIX or Windows-drive form)
  *) fail "target path must be absolute, got '$RAW_TARGET'." ;;
esac

# Canonicalize via the directory (the file itself must not exist yet).
TARGET_DIR="$(dirname "$RAW_TARGET")"
TARGET_NAME="$(basename "$RAW_TARGET")"
[ -d "$TARGET_DIR" ] || fail "target directory '$TARGET_DIR' does not exist."
CANON_DIR="$(cd "$TARGET_DIR" && pwd)"
TARGET="$CANON_DIR/$TARGET_NAME"

# Approved environment: the new file must live directly inside apps/api/prisma — never
# elsewhere on disk, and never inside a subdirectory that could alias an existing path.
case "$TARGET" in
  "$PRISMA_DIR"/*) : ;;
  *) fail "target '$TARGET' is outside the approved environment ($PRISMA_DIR)." ;;
esac
[ "$(dirname "$TARGET")" = "$PRISMA_DIR" ] || fail "target must be a direct child of $PRISMA_DIR, not a subdirectory."

# Exact-path denylist, read from the single DB-C02.2 environment registry (not a hardcoded
# filename array here, and not a suffix match — a suffix match would also wrongly reject an
# unrelated file like crm.dev.local.sqlite). Checked again here, immediately before the only
# writable connection this script ever opens against TARGET, not only earlier in the
# path-validation sequence.
if is_protected_path "$TARGET" && ! is_create_authorized "$TARGET"; then
  fail "target '$TARGET' is a preserved or protected database (per environmentRegistry.cjs). Use a different file name."
fi

# This is initial creation of an empty database: the target, and every SQLite sidecar file
# that could indicate one already exists in some form, must be absent. This is the actual
# target-identity check before any writable connection opens — existence (or non-existence) is
# verified again right here, not only inferred from path validation above. It is still only a
# check, not a reservation — DB-C02.5 below is what actually closes the check-then-create race.
for suffix in "" "-wal" "-shm" "-journal"; do
  [ ! -e "${TARGET}${suffix}" ] || fail "'${TARGET}${suffix}' already exists. This script only creates a brand-new database file."
done

# DB-C02.5: a prior `[ ! -e "$TARGET" ]` check (immediately above, and earlier in path
# validation) does NOT establish exclusive ownership of $TARGET for the rest of this script —
# two concurrent invocations could both pass that check before either writes anything. The
# actual database is therefore built and verified inside an EXCLUSIVELY-CREATED, uniquely-named
# staging directory first (never at $TARGET directly), and only "published" to $TARGET
# afterward via a single hard-link (`ln`) call — which is atomic create-if-absent on this
# filesystem (confirmed: it fails with a nonzero exit and leaves the existing destination
# completely untouched if the destination already exists, rather than silently overwriting it,
# unlike `mv`/`cp`/Node's own `fs.renameSync` on Windows, none of which refuse an existing
# destination). Whichever of two competing invocations wins the `ln` race keeps its own
# candidate; the loser's candidate is discarded from its own staging directory, and the
# winner's target is never touched by the loser.
RUN_ID="pid$$-$(date +%s)-$RANDOM"
STAGING_DIR="$(mktemp -d "${TMPDIR:-$PRISMA_DIR}/dbc02-init.$RUN_ID.XXXXXXXX")" \
  || fail "could not create an exclusively-owned staging directory for this initialization run."
echo "Run identity: $RUN_ID (staging directory: $STAGING_DIR)"
STAGED_DB="$STAGING_DIR/candidate.sqlite"
WIN_STAGED_DB="$(to_win_path "$STAGED_DB")"

cleanup_staging() {
  # Only ever removes files/directories this run itself created inside its own exclusively-owned
  # staging directory — never $TARGET, and never anything outside $STAGING_DIR. Safe to call
  # unconditionally, whether this run succeeded, lost the publish race, or failed outright.
  rm -rf "$STAGING_DIR"
}
# DB-C02.6: an EXIT trap alone already covers normal completion, every `fail`/`exit 1` path, and
# `set -e`'s own errexit — but bash does not guarantee the EXIT trap also runs if this process is
# killed by an untrapped signal (e.g. SIGINT from Ctrl-C, SIGTERM) before reaching a point where
# it would exit normally. Explicit INT/TERM traps make interrupted execution behave the same as
# any other failure: clean up this run's own staging directory, then exit nonzero — never report
# success, and never leave the trap silently swallowed by the signal.
trap 'cleanup_staging; exit 130' INT
trap 'cleanup_staging; exit 143' TERM
trap cleanup_staging EXIT
# If this process is killed by SIGKILL (or the machine loses power) before any of the above
# traps can run, $STAGING_DIR is abandoned on disk with no cleanup at all — traps cannot protect
# against that. Such a directory is always named "dbc02-init.<runid>.<random>" directly under
# $PRISMA_DIR or $TMPDIR (never anywhere else), is never aliased to $TARGET (publication only
# ever happens via the one-shot `ln` below, which does not remove the staging copy), and is
# always safe to inspect or remove later by a SEPARATE, deliberate, manual pass — this script
# itself never auto-deletes a staging directory it did not create in this very invocation.

echo "Building candidate database in staging: $STAGED_DB ..."
if ! sqlite3 -bail "$WIN_STAGED_DB" "PRAGMA foreign_keys = ON;" ".read $WIN_INITIAL_SQL"; then
  fail "sqlite3 failed applying initial_create.sql to the staged candidate (SQL execution failure)."
fi
[ -f "$STAGED_DB" ] || fail "sqlite3 reported success but the staged candidate was not created."

run_acceptance_checks "$STAGED_DB"

# Re-check immediately before publish, not only at the top of this branch: this does not by
# itself close the race (a true TOCTOU window remains between this check and the `ln` call
# below), but it does catch the common case cheaply before attempting the atomic publish, and
# the `ln` call below is what actually makes the outcome race-safe regardless.
[ ! -e "$TARGET" ] || fail "'$TARGET' was created by another process while this run was building its candidate. Refusing to overwrite it; this run's own candidate is discarded."

LN_ERROR_LOG="$STAGING_DIR/ln-error.log"
if ! ln "$STAGED_DB" "$TARGET" 2>"$LN_ERROR_LOG"; then
  LN_ERROR="$(cat "$LN_ERROR_LOG" 2>/dev/null || true)"
  fail "could not publish to '$TARGET' (another process most likely created it first — this run's own candidate is discarded, and the existing '$TARGET' was NOT touched or overwritten): $LN_ERROR"
fi

trap - EXIT
cleanup_staging
echo "Done: $TARGET"
