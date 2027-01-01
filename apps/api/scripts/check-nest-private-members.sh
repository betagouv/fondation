#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

decorator='^@(Injectable|Controller|Catch|Module|Command|SubCommand)\('
member='^[[:space:]]+((static|readonly|async|accessor|get|set)[[:space:]]+)*\*?#[[:alnum:]_]+'

files=$(grep -rlE --include='*.ts' --exclude-dir=generated "$decorator" src)
# grep exits with 1 when nothing matches, and with 2 on a real error, which must fail the check
# shellcheck disable=SC2086
violations=$(grep -nE "$member" $files) || [ $? -eq 1 ]

if [ -n "$violations" ]; then
  count=$(printf '%s\n' "$violations" | wc -l | tr -d ' ')
  {
    printf '\n#members in Nest classes (%s). Use the private keyword instead:\n\n' "$count"
    printf '%s\n' "$violations"
  } >&2
  exit 1
fi

echo 'OK: Nest classes use private.'
