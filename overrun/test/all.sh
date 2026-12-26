#!/bin/bash
# npm test: builds, then every part, a few at a time. Fails if any part does.
cd "$(dirname "$0")/.." || exit 1; npm run build > /tmp/overrun-build.log 2>&1 || { tail -30 /tmp/overrun-build.log; exit 1; }
export d=$(mktemp -d); one() { f="$d/$(echo "$1" | tr -c 'a-zA-Z0-9.\n' _)"; timeout 560 bash -c "$1" > "$f" 2>&1 || { echo "FAILED: $1 (exit $?)" >> "$f"; touch "$d/.bad"; }; }; export -f one
printf '%s\n' "npx vite-node test/drive.ts" "npx vite-node test/turn.ts" "npx vite-node dev/knock.ts cedar falke" "npx vite-node dev/knock.ts quay vela" "npx vite-node test/net.ts cedar" "npx vite-node test/net.ts quay" "node test/play.cjs menus" "node test/play.cjs touch" "node test/play.cjs quick" "node test/play.cjs loud" "node test/play.cjs career" "node test/play.cjs trial" "node test/play.cjs tracks:cedar.mist.vela" "node test/play.cjs tracks:quay.rain.goblin" "node test/play.cjs tracks:mesa.dusk.cumbre" "node test/play.cjs tracks:halden.night.sorano" | xargs -P "${P:-2}" -d '\n' -I{} bash -c 'one "{}"'
cat "$d"/*; [ ! -e "$d/.bad" ]; r=$?; rm -r "$d"; exit $r
