#!/bin/bash
# Plays the real app with made-up fingers, one process for each part with saved houses of its own, two at a time.  test/play.sh <folder for pictures> [rooms|big|house|homes|yard|duel|stop|kill]
cd "$(dirname "$0")/.."; O=$1; mkdir -p "$O"
part() { local h; h=$(mktemp -d); XDG_DATA_HOME="$h" timeout 900 xvfb-run -a -s "-screen 0 2772x1280x24" godot --audio-driver Dummy --path . res://test/play.tscn --resolution 1386x640 -- "$O" $1 > "$O/$1.log" 2>&1; rm -rf "$h"; }
export -f part; export O; case "$2" in
  rooms) L=(fit plans tools edit carry fronts "time walk" save kitchen "pinch calm") ;;
  big) L=(big "big more" lit "lit walls") ;;
  house) L=(cool doors "views colour" shelves into idle house person) ;;
  homes) L=(open hitch career build plan site feet put) ;;
  yard) L=(garden yard yardjob places) ;;
  duel) godot --headless --path . res://dev/link.tscn | grep -E "^(ok|FAILED)|checks," | tee "$O/link.txt"; grep -q "checks, 0 failed" "$O/link.txt" || exit 1; SECS=${SECS:-300} test/duel.sh "$O/plain" plain; exit $? ;;
  stop|kill) SECS=${SECS:-300} test/duel.sh "$O/$2" "$2"; exit $? ;;
  *) L=(big "big more" lit "lit walls" cool fit plans tools edit carry fronts open doors "time walk" save kitchen "pinch calm" "views colour" shelves into idle house person hitch career build plan site feet put garden yard yardjob places) ;;
esac
printf '%s\n' "${L[@]}" | xargs -P 2 -I{} bash -c 'part "{}"'
bad=0; for l in "$O"/*.log; do echo "== $(basename "$l" .log)"; grep -E "^(ok|FAILED|  )|checks," "$l"; grep -qE "FAILED|SCRIPT ERROR" "$l" && bad=1; grep -q "checks, 0 failed" "$l" || { echo "FAILED: $(basename "$l" .log) did not finish"; tail -20 "$l"; bad=1; }; done; exit $bad
