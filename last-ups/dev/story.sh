#!/bin/bash
# every chapter at once: bash dev/story.sh [tries]
cd "$(dirname "$0")/.."; d=$(mktemp -d); for i in 1 2 3 4 5 6; do npx vite-node dev/story.ts $i ${1:-24} > $d/$i & done; wait; cat $d/?; rm -r $d
