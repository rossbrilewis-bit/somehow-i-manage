#!/bin/bash
# npm test: everything that needs no screen. Prints results and failures, and fails if anything did.
cd "$(dirname "$0")/.." || exit 1; export TMPDIR=${TMPDIR:-/tmp}; r=0; dev/run.sh test/rules.ts | grep -v deprecated; [ "${PIPESTATUS[0]}" = 0 ] || { echo "FAILED: rules"; r=1; }; dev/run.sh test/pace.ts || { echo "FAILED: pace"; r=1; }; test/chase.sh || { echo "FAILED: chase"; r=1; }; LIMIT=600 test/story.sh 3 || { echo "FAILED: story"; r=1; }; exit $r
