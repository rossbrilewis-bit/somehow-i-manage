#!/bin/bash
# npm test: every part of run.ts, a few at a time, each on its own. Prints only results and failures, and fails if any part did.
cd "$(dirname "$0")/.." || exit 1; d=$(mktemp -d); export d
one() { timeout 280 npx vite-node test/run.ts $1 > "$d/${1// /}" 2>&1 || echo "FAILED: $1 (exit $?)" | tee -a "$d/${1// /}" >> "$d/.bad"; }; export -f one
printf '%s\n' "goals 1 2 3" "goals 4 5 6" courses races network lazy career rules flying pace | xargs -P "$(nproc)" -d '\n' -I{} bash -c 'one "{}"'
cat "$d"/*; [ ! -s "$d/.bad" ]; r=$?; rm -r "$d"; exit $r
