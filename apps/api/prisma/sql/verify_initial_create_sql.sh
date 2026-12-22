#!/usr/bin/env bash
# DB-C01 closure §3.2: the NON-MUTATING verification operation. Re-assembles the candidate SQL
# from the CURRENT schema.prisma and custom SQL inputs (same assembly as generation — see
# assemble_initial_create_sql.sh), writes the candidate ONLY into an exclusively-owned temporary
# directory this script creates and always removes, and compares it against the real, reviewed
# prisma/sql/initial_create.sql. It NEVER writes to the real file.
#
# Exit 0 — the authoritative artifact still agrees with its current source inputs.
# Exit 1 — they disagree (schema.prisma or a custom SQL file changed without regenerating
#          initial_create.sql), or a precondition failed. Prints a unified diff on disagreement.
#
# Only one line of the candidate is excluded from comparison: assemble_initial_create_sql.sh's
# own "-- Generated: <timestamp> from Prisma <version>." line, which is non-semantic (it records
# WHEN generation ran, not WHAT was generated) — everything else is compared verbatim, so no
# meaningful SQL content (including inside quoted strings) is normalized away.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REAL="$SCRIPT_DIR/initial_create.sql"

fail() { echo "REFUSED: $*" >&2; exit 1; }

[ -f "$REAL" ] || fail "$REAL does not exist — run generate_initial_create_sql.sh first."

# Exclusively-owned temporary directory: mktemp -d both creates and proves ownership of a
# brand-new, uniquely-named directory in one atomic step (not a random name plus a separate
# existsSync-style check), and is always removed on exit, success or failure.
TMPDIR_OWNED="$(mktemp -d "${TMPDIR:-/tmp}/dbc01-verify.XXXXXXXX")"
cleanup() { rm -rf "$TMPDIR_OWNED"; }
trap cleanup EXIT

CANDIDATE="$TMPDIR_OWNED/initial_create.candidate.sql"
"$SCRIPT_DIR/assemble_initial_create_sql.sh" > "$CANDIDATE"

STRIP_HEADER='/^-- Generated: .* from Prisma .*\.$/d'
REAL_STRIPPED="$TMPDIR_OWNED/real.stripped.sql"
CANDIDATE_STRIPPED="$TMPDIR_OWNED/candidate.stripped.sql"
sed "$STRIP_HEADER" "$REAL" > "$REAL_STRIPPED"
sed "$STRIP_HEADER" "$CANDIDATE" > "$CANDIDATE_STRIPPED"

if diff -u "$REAL_STRIPPED" "$CANDIDATE_STRIPPED" > "$TMPDIR_OWNED/diff.txt"; then
  echo "AGREE: initial_create.sql matches its current source inputs (schema.prisma + custom SQL files)."
  exit 0
else
  echo "MISMATCH: initial_create.sql does NOT match its current source inputs." >&2
  cat "$TMPDIR_OWNED/diff.txt" >&2
  exit 1
fi
