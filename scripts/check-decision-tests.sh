#!/usr/bin/env bash
# Business decisions are tests, and those tests are locked (AGENTS.md "Business decisions are tests"). Fails when a
# line of a test in decision-tests.txt was changed or removed, or a test there is skipped, unless a commit says
# "Decision-change: <what the founder decided>". New tests are always fine.
#
#   pnpm test:locked            since the branch left origin/main, with uncommitted changes
#   BASE=<commit> pnpm test:locked
set -euo pipefail
cd "$(dirname "$0")/.."
LIST=scripts/decision-tests.txt

base=${BASE:-}
# Empty, or all zeros on the first push of a branch.
if [[ -z ${base//0/} ]]; then base=$(git merge-base origin/main HEAD); fi
git cat-file -e "$base^{commit}" 2>/dev/null || { echo "test:locked: no commit $base to compare with"; exit 1; }

# The list as it was: taking a file off it doesn't unlock it.
locked=$(git show "$base:$LIST" 2>/dev/null || true)
if [[ -z $locked ]]; then echo "test:locked ok (nothing was locked at ${base:0:7})"; exit 0; fi

bad=()
while IFS= read -r file; do
  [[ -z $file ]] && continue
  diff=$(git diff --no-renames --unified=0 "$base" -- "$file")
  removed=$(git diff --no-renames --numstat "$base" -- "$file" | cut -f2)
  if [[ ${removed:-0} != 0 ]]; then bad+=("$file: lines changed or removed"); fi
  if grep -qE '^\+.*\.(skip|only|fixme|todo|fails?)\b' <<<"$diff"; then bad+=("$file: a test is skipped"); fi
done <<<"$locked"
while IFS= read -r file; do
  if [[ -n $file ]] && ! grep -qxF -- "$file" "$LIST" 2>/dev/null; then bad+=("$LIST: $file taken off the list"); fi
done <<<"$locked"

if ((${#bad[@]} == 0)); then echo "test:locked ok"; exit 0; fi
if git log --format=%B "$base..HEAD" | grep -qE '^Decision-change: .{5,}'; then
  echo "test:locked ok, the founder changed a decision:"
  git log --format=%B "$base..HEAD" | grep -E '^Decision-change: '
  exit 0
fi
echo "Locked decision tests were changed without the founder's word:"
printf '  %s\n' "${bad[@]}"
echo 'Fix the code instead. If the founder decided it: add "Decision-change: <what>" to the commit message.'
exit 1
