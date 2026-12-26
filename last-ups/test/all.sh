#!/bin/bash
# npm test: every part at once, each on its own. Prints only results and failures, and fails if any part did.
cd "$(dirname "$0")/.." || exit 1; d=$(mktemp -d); export d
one() { f="$d/$(echo "$1" | tr -d " ")"; c="test/run.ts $1"; timeout 280 npx vite-node $c > "$f" 2>&1 || echo "FAILED: $1 (exit $?)" | tee -a "$f" >> "$d/.bad"; }; export -f one
printf '%s\n' "network a" "network b" "goals 6" "goals 5" "network c" "network d" "goals 4" "goals 3" "goals 2" "goals 1" yours setup rules flying career pace | xargs -P "$(nproc)" -d '\n' -I{} bash -c 'one "{}"'
cat "$d"/*; [ ! -s "$d/.bad" ]; r=$?; rm -r "$d"; exit $r
