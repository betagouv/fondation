#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

decorator='^@(Injectable|Controller|Catch)\('
member='^[[:space:]]+((static|readonly|async|get|set)[[:space:]]+)*#[[:alnum:]_]+'

files=$(grep -rlE --include='*.ts' --exclude-dir=generated "$decorator" src)
violations=$(printf '%s\n' "$files" | xargs grep -nE "$member" /dev/null || true)

if [ -n "$violations" ]; then
  count=$(printf '%s\n' "$violations" | wc -l | tr -d ' ')
  {
    printf '\n#members in Nest classes (%s). Use the private keyword instead:\n\n' "$count"
    printf '%s\n' "$violations"
  } >&2
  exit 1
fi

echo 'OK: Nest classes use the private keyword.'
