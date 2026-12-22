#!/usr/bin/env bash
# DB-C01 closure §3.2: the single assembly procedure shared by `generate_initial_create_sql.sh`
# (writes the real, reviewed `initial_create.sql`) and `verify_initial_create_sql.sh`
# (non-mutating: writes only into a caller-supplied, exclusively-owned temporary location and
# never touches the real file). Keeping exactly one assembly implementation means the two
# operations can never silently drift apart from each other — a change to how the file is built
# only ever has to be made here.
#
# Writes the assembled SQL to stdout. Takes no arguments; always reads schema.prisma and the two
# custom SQL files from their fixed, real locations (the SOURCE inputs are never a caller-chosen
# path — only the generated OUTPUT's destination differs between the two callers).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
SCHEMA_PATH="$API_DIR/prisma/schema.prisma"
CUSTOM_SQL="$SCRIPT_DIR/crm_p0_db_initial_constraints.sql"
IMMUTABILITY_SQL="$SCRIPT_DIR/numbering_allocation_immutability.sql"
LOCAL_PRISMA="$API_DIR/../../node_modules/.bin/prisma"

[ -x "$LOCAL_PRISMA" ] || { echo "REFUSED: local Prisma CLI not found at $LOCAL_PRISMA" >&2; exit 1; }

# DB-C01 closure §2 (decision log correction): actual source inspection confirms this generation
# pipeline uses ONLY `prisma migrate diff --from-empty --to-schema-datamodel`, never
# `prisma db push`, to produce the native DDL below. `prisma db push` is used elsewhere in this
# project only as a step inside TEST-database bootstrapping scripts unrelated to this authoritative
# artifact — it has no role in generating or verifying `initial_create.sql` itself.
NATIVE_SQL="$("$LOCAL_PRISMA" migrate diff --from-empty --to-schema-datamodel "$SCHEMA_PATH" --script)"
PRISMA_VERSION="$("$LOCAL_PRISMA" --version 2>/dev/null | grep '^prisma' | awk '{print $3}')"

echo "-- DB-C01: authoritative initial creation SQL for a brand-new, empty Testron ONE database."
echo "-- GENERATED FILE — do not hand-edit. Regenerate with prisma/sql/generate_initial_create_sql.sh"
echo "-- whenever schema.prisma or crm_p0_db_initial_constraints.sql changes, then review the diff"
echo "-- before committing. Source of truth order: schema.prisma (native tables/indexes/FKs) +"
echo "-- crm_p0_db_initial_constraints.sql (partial indexes + triggers Prisma cannot express) +"
echo "-- numbering_allocation_immutability.sql (append-only protection, DB-C01 §6)."
echo "--"
# NON-SEMANTIC HEADER LINE: this exact line (and only this line) is excluded by
# verify_initial_create_sql.sh's comparison — everything else in this file is compared verbatim.
echo "-- Generated: $(date -u +%Y-%m-%dT%H:%M:%SZ) from Prisma $PRISMA_VERSION."
echo
echo "$NATIVE_SQL"
echo
echo "-- ===== Custom constraints (crm_p0_db_initial_constraints.sql) ====="
echo
cat "$CUSTOM_SQL"
echo
echo "-- ===== NumberingAllocation append-only protection (DB-C01 §6) ====="
echo
cat "$IMMUTABILITY_SQL"
