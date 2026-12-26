#!/bin/bash
# the chase checks, several at once
cd "$(dirname "$0")/.."; export TMPDIR=${TMPDIR:-/tmp}; dev/run.sh test/chase.ts none > /dev/null || exit 1; r=0; P=(); O=$(mktemp -d); i=0; for a in "drive 2" "lazy 2" "flee 4 0" "flee 4 1" "flee 4 2"; do i=$((i+1)); timeout 170 node $TMPDIR/ls-chase.mjs $a > $O/$i 2>&1 & P+=($!); done; for p in ${P[@]}; do wait $p || r=1; done; cat $O/* | grep -v deprecated; rm -r $O; exit $r
