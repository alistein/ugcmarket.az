#!/usr/bin/env bash
# Regenerates src/types/database.ts from the LIVE database, over SSH (pnpm db:types:remote). Reads only.
# The generator can't see everything, so the committed file has hand-made corrections (columns filled by a trigger are
# optional on insert, function results can be null). Keep them: take only the new parts from the diff.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_SSH=${DB_SSH:-$(sed -n 's/^DB_SSH=//p' .env.local 2>/dev/null | tr -d "\"' " | tail -1)}
[ -n "$DB_SSH" ] || { echo "Set DB_SSH=user@host in .env.local first"; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
ssh -o ConnectTimeout=15 "$DB_SSH" 'bash -s' > "$work/database.ts" <<'REMOTE'
version=$(docker inspect -f "{{.Config.Image}}" supabase-rest | sed "s/.*:v//")
docker exec supabase-meta node -e '
  const q = "included_schemas=public,graphql_public&detect_one_to_one_relationships=true&postgrest_version=" + process.argv[1];
  fetch("http://127.0.0.1:8080/generators/typescript?" + q)
    .then(async (r) => { if (!r.ok) throw new Error("HTTP " + r.status); process.stdout.write(await r.text()); })
    .catch((e) => { console.error(e.message); process.exit(1); });' "$version"
REMOTE
grep -q "^export type Database" "$work/database.ts" || { echo "The server sent no types, nothing changed"; exit 1; }
pnpm exec prettier --config .prettierrc.json --stdin-filepath src/types/database.ts < "$work/database.ts" > "$work/formatted.ts"
cp "$work/formatted.ts" src/types/database.ts
echo "src/types/database.ts updated. Check git diff: keep the hand-made corrections (nulls, optional columns), then pnpm typecheck"
