#!/bin/sh
# Work the medal times out again. Do this whenever a car, a course or the driving changes.
cd "$(dirname "$0")/.."; d=$(mktemp -d); for c in cedar halden mesa quay; do echo "$c f"; echo "$c r"; done | xargs -P "${P:-4}" -L1 sh -c 'npx vite-node dev/medals.ts $1 $2 > "$0/$1-$2"' "$d"
for c in cedar halden mesa quay; do for r in f r; do [ -s "$d/$c-$r" ] || { echo "FAILED: no times for $c $r"; exit 1; }; done; done
{ echo "// Best laps by the best computer driver. Written by tools/medals.sh: do not change by hand."; echo "export const MEDALS: Record<string, Record<string, number>> = {"; cat "$d"/*; echo "};"; } > src/play/medals.ts; rm -r "$d"
