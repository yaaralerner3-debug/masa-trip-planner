#!/usr/bin/env bash
# Runs the permission checks on a throwaway local Postgres. Nothing leaves this computer.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; bin="${PG_BIN:-/usr/lib/postgresql/16/bin}"; dir="$(mktemp -d)"; as=()
if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; as=(runuser -u postgres --); fi
trap '"${as[@]}" "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
cd "$dir"
"${as[@]}" "$bin/initdb" -D "$dir/db" -A trust -U postgres >/dev/null
"${as[@]}" "$bin/pg_ctl" -D "$dir/db" -o "-k $dir -c listen_addresses=''" -l "$dir/log" -w start >/dev/null
run() { "${as[@]}" "$bin/psql" -h "$dir" -U "${2:-postgres}" -d postgres -qAt -v ON_ERROR_STOP=1 < "$1"; }
run "$here/setup.sql"; run "$here/../migrations/001_trips.sql" trip_owner; run "$here/rls.sql" 2>&1 | sed -n 's/.*NOTICE: *//p; /ERROR/p; /FAILED/p' | tee "$dir/out" ; ! grep -q 'ERROR\|FAILED' "$dir/out"
echo "$(grep -c '^ok' "$dir/out") checks passed"
