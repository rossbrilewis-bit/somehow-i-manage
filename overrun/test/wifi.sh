#!/bin/bash
# Every awkward WiFi case, a few at a time, against dist/: bash test/wifi.sh HUBDIR
cd "$(dirname "$0")/.." || exit 1; export HUB=$1 d=$(mktemp -d); one() { timeout 230 node test/wifi.cjs "$HUB" "$1" > "$d/$1" 2>&1 || { echo "FAILED: $1 (exit $?)" >> "$d/$1"; touch "$d/.bad"; }; }; export -f one
printf '%s\n' app.3.bad app.cut web.cut app.rejoin web.rejoin app.leave=guest app.leave=host web.leave=host app.load=guest app.load=host web.load=host app.slow=guest app.slow=host app.away web.3.code | xargs -P "${P:-3}" -I{} bash -c 'one "{}"'
cat "$d"/*; [ ! -e "$d/.bad" ]; r=$?; rm -r "$d"; exit $r
