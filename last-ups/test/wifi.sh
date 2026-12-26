#!/bin/bash
# Every awkward WiFi case, three at a time: bash test/wifi.sh HUBDIR [SHOTS]
cd "$(dirname "$0")/.." || exit 1; export HUB=$1 SHOTS=$2 d=$(mktemp -d); one() { f="$d/${1// /_}"; echo "== ${1:-plain}" > "$f"; env $1 timeout 150 node test/wifi.cjs "$HUB" $SHOTS >> "$f" 2>&1 || { echo "FAILED: ${1:-plain}" >> "$f"; touch "$d/.bad"; }; }; export -f one
printf '%s\n' MODE=duel "MODE=derby N=3" "BAD=1 N=3" "SLOW=guest" "SLOW=host" "LEAVE=guest N=3" "LEAVE=host" "LOADLEAVE=guest" "LOADLEAVE=host" "REJOIN=1" "MODE=derby LEAVE=guest" | xargs -P "${P:-3}" -d '\n' -I{} bash -c 'one "{}"'
cat "$d"/*; [ ! -e "$d/.bad" ]; r=$?; rm -r "$d"; exit $r
