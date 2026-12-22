#!/usr/bin/env bash
# DB-C01 §3/§4, refactored under DB-C01 closure §3.2: the EXPLICIT-GENERATION operation. Writes
# the real, reviewed, version-controlled prisma/sql/initial_create.sql. The actual assembly logic
# lives in assemble_initial_create_sql.sh, shared with verify_initial_create_sql.sh (the
# non-mutating counterpart) so the two operations cannot silently diverge.
#
# Run this whenever schema.prisma or a custom SQL input changes, then review the diff before
# committing. Use verify_initial_create_sql.sh to CHECK agreement without writing anything.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$SCRIPT_DIR/initial_create.sql"

"$SCRIPT_DIR/assemble_initial_create_sql.sh" > "$OUT"
echo "Wrote $OUT"
