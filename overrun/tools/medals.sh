#!/bin/sh
# Work the medal times out again. Do this whenever a car, a course or the driving changes.
cd "$(dirname "$0")/.."; for c in cedar halden mesa quay; do npx vite-node dev/medals.ts $c > /tmp/medal-$c.txt & done; wait
{ echo "// Best laps by the best computer driver. Written by tools/medals.sh: do not change by hand."; echo "export const MEDALS: Record<string, Record<string, number>> = {"; cat /tmp/medal-cedar.txt /tmp/medal-halden.txt /tmp/medal-mesa.txt /tmp/medal-quay.txt; echo "};"; } > src/play/medals.ts
