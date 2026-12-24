#!/usr/bin/env bash
# Runs the migrations and the privacy tests on a throwaway Postgres.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
dir=$(mktemp -d)
as=()
if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; as=(runuser -u postgres --); fi
stop() { "${as[@]}" "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"; }
trap stop EXIT
cd "$dir"
"${as[@]}" "$bin/initdb" -D "$dir/db" -A trust -U postgres >/dev/null
"${as[@]}" "$bin/pg_ctl" -D "$dir/db" -w -o "-c listen_addresses='' -k $dir" -l "$dir/log" start >/dev/null
cd - >/dev/null
sql() { cat "$@" | psql -X -q -v ON_ERROR_STOP=1 -h "$dir" -U postgres -d postgres; }
sql tests/shim.sql migrations/*.sql
sql tests/privacy.sql 2>&1 | sed 's/^.*NOTICE: *//' | grep -v '^\s*$\|must_\|^-*$\|row)\|log_workout'
echo "Database tests passed"
