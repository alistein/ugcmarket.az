#!/usr/bin/env bash
# Database access tests: who can read and write what with the public key (RLS policies and grants).
#
#   pnpm test:rls                      all migrations, then scripts/test-rls.sql
#   pnpm test:rls --prove              also checks that the tests fail without each fixing migration
#   PG_BIN=/path/to/pg17/bin pnpm test:rls
#
# Runs on its own throwaway Postgres 17 (temporary directory, unix socket only, no TCP). It never touches a
# real database: every connection setting from the environment is dropped first.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
prove=0
case "${1:-}" in
  "") ;;
  --prove) prove=1 ;;
  *) echo "usage: scripts/test-rls.sh [--prove]" >&2; exit 2 ;;
esac

for v in $(compgen -e | grep '^PG' | grep -v '^PG_BIN$' || true); do unset "$v"; done
# Postgres on macOS does not start without a valid locale in the environment.
export LC_ALL=C

is17() { [ -x "$1/initdb" ] && "$1/initdb" --version | grep -q ' 17\.'; }
bin=""
path_initdb="$(command -v initdb || true)"
for dir in "${PG_BIN:-}" "${path_initdb%/initdb}" /opt/homebrew/opt/postgresql@17/bin; do
  if [ -n "$dir" ] && is17 "$dir"; then bin="$dir"; break; fi
done
if [ -z "$bin" ]; then
  echo "Postgres 17 not found. Install it (brew install postgresql@17) or set PG_BIN." >&2
  exit 1
fi

# A socket path is limited to about 100 characters, so a long TMPDIR falls back to /tmp.
base="${TMPDIR:-/tmp}"
[ "${#base}" -gt 60 ] && base=/tmp
work="$(mktemp -d "${base%/}/ugc-rls.XXXXXX")"
cleanup() {
  status=$?
  trap - EXIT
  if [ -f "$work/data/postmaster.pid" ]; then
    "$bin/pg_ctl" -D "$work/data" -m immediate -w stop >/dev/null 2>&1 || true
  fi
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

"$bin/initdb" -D "$work/data" -U postgres -A trust -E UTF8 --locale-provider=builtin \
  --builtin-locale=C.UTF-8 --locale=C --no-sync >"$work/initdb.log" 2>&1 ||
  { cat "$work/initdb.log" >&2; exit 1; }
"$bin/pg_ctl" -D "$work/data" -w -l "$work/server.log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$work' -c fsync=off -c full_page_writes=off" \
  start >/dev/null || { cat "$work/server.log" >&2; exit 1; }

sql() { "$bin/psql" -X -q -v ON_ERROR_STOP=1 -h "$work" -U postgres "$@"; }

# build <database> [migration file to leave out]
build() {
  sql -d postgres -c "create database $1"
  sql -d "$1" -f "$root/scripts/test-rls-stubs.sql"
  local f
  for f in "$root"/supabase/migrations/*.sql; do
    [ "$(basename "$f")" = "${2:-}" ] && continue
    # pg_cron and pg_net are not part of plain Postgres; the stubs provide what the migrations call.
    if ! sed -E 's/^create extension if not exists (pg_cron|pg_net);//' "$f" |
      PGOPTIONS='-c client_min_messages=warning' sql -d "$1" -f - >"$work/migration.log" 2>&1; then
      echo "Migration failed: $(basename "$f")" >&2
      cat "$work/migration.log" >&2
      return 1
    fi
  done
}

build rls
echo "All migrations applied, running the access tests"
sql -d rls -f "$root/scripts/test-rls.sql"

if [ "$prove" = 1 ]; then
  n=0
  # migration to leave out | the start of the names of the tests that must fail without it
  while IFS='|' read -r file tests; do
    n=$((n + 1))
    [ -f "$root/supabase/migrations/$file" ] || { echo "No such migration: $file" >&2; exit 1; }
    build "prove$n" "$file"
    if sql -d "prove$n" -f "$root/scripts/test-rls.sql" >"$work/prove.log" 2>&1; then
      echo "NOT PROVEN: the tests pass without $file" >&2
      exit 1
    fi
    if ! grep -q "FAIL  $tests" "$work/prove.log"; then
      echo "NOT PROVEN: without $file no \"$tests\" test failed" >&2
      cat "$work/prove.log" >&2
      exit 1
    fi
    echo "Without $file these fail, as they should:"
    grep 'FAIL  ' "$work/prove.log"
  done <<'LIST'
20261230100000_posts_read_closed_listing.sql|closed listing:
20261230110000_applications_no_direct_update.sql|application update:
20261230120000_campaign_pay_columns.sql|pay:
20261231140000_portfolio_delete_starting_folders.sql|portfolio: a creator deletes a starting folder
20261231150000_portfolio_no_starting_folders.sql|portfolio: a creator starts without folders
20261231160000_new_tables_locked.sql|new table:
20270102100000_result_expired.sql|application: the server writes "time ran out"
20270102110000_apply_needs_approval.sql|application: a pending creator cannot apply
LIST
fi
