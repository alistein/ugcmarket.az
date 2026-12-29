#!/usr/bin/env bash
# Applies new files from supabase/migrations to the LIVE database on our own server, over SSH.
#   pnpm db:status   what is new, changes nothing
#   pnpm db:push     backup, list, typed confirmation, then one transaction per file
# The server's address is DB_SSH in .env.local (user@host): this repo is public, never commit it.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_SSH=${DB_SSH:-$(sed -n 's/^DB_SSH=//p' .env.local 2>/dev/null | tr -d "\"' " | tail -1)}
[ -n "$DB_SSH" ] || { echo "Set DB_SSH=user@host in .env.local first"; exit 1; }

MODE=${1:-push}
case $MODE in push | status) ;; *) echo "Usage: db-push.sh [push|status]"; exit 1 ;; esac

on_server() { ssh -o ConnectTimeout=15 "$DB_SSH" "$@"; }
# Same role as Supabase's own CLI: not a superuser, and the owner of our tables.
DB_CONTAINER=${DB_CONTAINER:-supabase-db} # another container only to test this script
PSQL="docker exec -i $DB_CONTAINER psql -X -q -v ON_ERROR_STOP=1 -U postgres -d postgres"

recorded=$(on_server "$PSQL -At" <<<"select version from supabase_migrations.schema_migrations order by version")
[ -n "$recorded" ] || { echo "The server has no migration history, stopping: every file would run again"; exit 1; }
newest=$(tail -1 <<<"$recorded")

pending=()
local_versions=""
for path in supabase/migrations/*.sql; do
  file=$(basename "$path" .sql)
  [[ $file =~ ^[0-9]{14}_[a-z0-9_]+$ ]] || { echo "Bad file name: $file.sql (expected 14 digits, _ and a-z 0-9 _)"; exit 1; }
  version=${file%%_*}
  local_versions+="$version"$'\n'
  grep -qx "$version" <<<"$recorded" || pending+=("$file")
done

missing=$(comm -23 <(sort <<<"$recorded") <(sort <<<"$local_versions"))
if [ -n "$missing" ]; then
  echo "The server has migrations this checkout does not (git pull first):"
  echo "$missing"
  exit 1
fi

echo "Live database: $(wc -l <<<"$recorded" | tr -d ' ') migrations applied, newest $newest"
if [ ${#pending[@]} -eq 0 ]; then
  echo "Nothing new"
  exit 0
fi
echo "New:"
for file in "${pending[@]}"; do
  note=""
  [[ ${file%%_*} < $newest ]] && note="  (older than the newest one on the server)"
  echo "  $file$note"
done
[ "$MODE" = status ] && exit 0

read -r -p "Apply ${#pending[@]} to the LIVE database? Type yes: " answer
[ "$answer" = yes ] || { echo "Nothing changed"; exit 1; }

backup="/opt/ugcmarket/backups/db-before-push-$(date -u +%Y-%m-%d-%H%M%S).dump"
on_server "umask 077; docker exec $DB_CONTAINER pg_dump -U supabase_admin -d postgres -Fc > $backup && [ \$(stat -c %s $backup) -gt 1000000 ]" ||
  { echo "The backup failed, nothing changed"; exit 1; }
echo "Backup on the server: $backup"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
for file in "${pending[@]}"; do
  echo "Applying $file"
  {
    cat "supabase/migrations/$file.sql"
    printf "\n;\ninsert into supabase_migrations.schema_migrations (version, name) values ('%s', '%s');\n" "${file%%_*}" "${file#*_}"
  } > "$work/$file.sql"
  sum=$(shasum -a 256 "$work/$file.sql" | cut -d' ' -f1)
  remote="/tmp/ugc-$file.sql"
  # Uploaded and checked before it runs: psql would commit a file cut short by a lost connection.
  on_server "umask 077; cat > $remote" < "$work/$file.sql"
  on_server "echo '$sum  $remote' | sha256sum -c --quiet && $PSQL -1 < $remote; code=\$?; rm -f $remote; exit \$code" ||
    { echo "$file failed and was rolled back. Files before it stay applied"; exit 1; }
done
on_server "$PSQL" <<<"notify pgrst, 'reload schema'"
echo "Done. Now run: pnpm db:types:remote, check the diff, then pnpm typecheck"
