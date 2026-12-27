#!/bin/bash
# Reads every script and prints the mistakes, in a few seconds. Unknown Cat and Store are fine: the game loads those itself.
cd "$(dirname "$0")/.."; for f in src/*.gd dev/*.gd test/*.gd; do (timeout 50 godot --headless --path . --check-only -s "res://$f" 2>&1 | grep -A1 -E "SCRIPT ERROR" | grep -v '^--' | paste - - | cut -c1-260 | grep -vE "found: (Cat|Store)|Could not (res|par)|Compile Error" | sed "s|^|$f: |") & while [ $(jobs -r | wc -l) -ge 4 ]; do sleep .1; done; done; wait
for f in src/fx/*.gdshader; do grep -qE "unshaded|shader_type sky|specular_disabled|sunlight.gdshaderinc" $f || echo "$f: must use sunlight.gdshaderinc, or phones show black dots with halos"; done
# "if a: b(); if c: d()" with an "else" under it does the same (add "# inner" at the end of the first line where that is what is meant)
awk 'FNR==1{p=""} { if ($0 ~ /^\t*(else|elif)/ && p !~ /# inner/) { q=p; gsub(/"[^"]*"/,"",q); while (gsub(/\([^()]*\)/,"",q)); if (q ~ /^\t*(if|elif)[^;]*:.*; if [^;]*:/) { match($0,/^\t*/); a=RLENGTH; match(p,/^\t*/); if (a==RLENGTH) print FILENAME ":" FNR ": this else belongs to the last if above it" } } p=$0 }' src/*.gd
# "if a: if b: c()" with an "else" under it: the else goes to the inner if
awk 'FNR==1{p=""} { if ($0 ~ /^\t*(else|elif)/ && p ~ /^\t*(if|elif|else)[^#"]*: *if /) { match($0,/^\t*/); a=RLENGTH; match(p,/^\t*/); if (a==RLENGTH) print FILENAME ":" FNR ": this else belongs to the inner if above it" } p=$0 }' src/*.gd
