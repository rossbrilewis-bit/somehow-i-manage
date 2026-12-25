#!/bin/sh
# sh dev/mkmedals.sh : works out src/play/medals.ts again after the riding has changed
T=$(mktemp -d); for s in bmx skate snow ski; do npx vite-node dev/medals.ts $s > $T/$s & done; npx vite-node dev/rivals.ts > $T/r & wait
(echo "// Gold, silver and bronze for every route. Made by dev/mkmedals.sh, from riders of three abilities."; echo "export const MEDALS: Record<string, [number, number, number]> = {"; cat $T/bmx $T/skate $T/snow $T/ski | sed 's# //.*##'; echo "};"; echo "/** the rider you meet in each contest, and roughly what they score */"; echo "export const RIVAL: Record<string, { skill: number; seed: number; power: number; about: number }> = {"; sed 's# //.*##' $T/r; echo "};") > $T/out && [ $(grep -c : $T/out) -ge 44 ] && cp $T/out src/play/medals.ts; rm -r $T
