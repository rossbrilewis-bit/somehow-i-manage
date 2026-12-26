#!/bin/bash
# Two copies of the game play a duel against each other on this computer.  test/duel.sh <folder> [plain|stop|kill]
#   plain: from the lobby to another round.  stop: the guest's phone is asleep for 15 seconds.  kill: the guest's game is closed in the middle and opened again.
cd "$(dirname "$0")/.."; O=$1; K=${2:-plain}; mkdir -p "$O"/{host,guest,back}; rm -f "$O"/*_going; H=$(mktemp -d); mkdir -p "$H/a" "$H/b"; export HP_NEAR=127.0.0.1 HP_SECONDS=${SECS:-150}
run() { if [ -n "$RUN" ]; then timeout 1100 $RUN "$@"; else timeout 1100 xvfb-run -a -s "-screen 0 2772x1280x24" godot "$@"; fi; }
one() { XDG_DATA_HOME="$H/$1" HP_NAME=$2 run --audio-driver Dummy --path . res://test/play.tscn --resolution ${RES:-1386x640} -- "$O/$3" $3 $4 > "$O/$3.log" 2>&1; }
one a Ross host $([ $K = plain ] || echo $K) & A=$!; sleep 3; one b Sam guest & B=$!
if [ $K != plain ]; then
  for i in $(seq 600); do [ -f "$O/guest_going" ] && break; sleep 1; done; sleep 4; P=$(pgrep -f -- "-- $O/guest guest" | xargs -I{} sh -c 'grep -q "^Name:.*godot" /proc/{}/status && echo {}')
  if [ $K = stop ]; then kill -STOP $P; sleep 15; kill -CONT $P; else kill -9 $P; wait $B; sleep 12; one b Sam back & B=$!; fi
fi
wait $A $B; bad=0; for l in host guest back; do [ -f "$O/$l.log" ] || continue; [ $l = guest ] && [ $K = kill ] && continue; echo "== $l"; grep -E "^(ok|FAILED|  )|checks," "$O/$l.log"; grep -qE "FAILED|SCRIPT ERROR" "$O/$l.log" && bad=1; grep -q "checks, 0 failed" "$O/$l.log" || { echo "FAILED: $l did not finish"; bad=1; }; done; rm -rf "$H"; exit $bad
