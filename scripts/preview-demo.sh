#!/usr/bin/env bash
# Starts a local Inkstone with the demo texts, and in front of it the site as it was built
# (`bun run build:demo`). Both stay in the background: `bunx astro preview stop` ends the site.
set -euo pipefail
cd "$(dirname "$0")/.."

log="$(mktemp)"
nohup bun scripts/demo.ts >"$log" 2>&1 &
demo=$!
# It says so once everything is published, and the site must not start before: it reads its keys then.
until grep -q "Inkstone with the demo texts" "$log"; do
	if ! kill -0 "$demo" 2>/dev/null; then
		echo "::error::The local Inkstone did not start"
		cat "$log"
		exit 1
	fi
	sleep 0.5
done

bunx astro preview --background
for _ in $(seq 1 60); do
	curl -fsS -o /dev/null http://localhost:4321/ && exit 0
	sleep 1
done
echo "::error::The site did not start"
bunx astro preview logs || true
exit 1
