#!/bin/bash
# Reads every script and prints the mistakes, in a few seconds. Run from anywhere.
cd "$(dirname "$0")/.."; for f in src/*.gd dev/*.gd; do (timeout 50 godot --headless --path . --check-only -s "res://$f" 2>&1 | grep -A1 -E "SCRIPT ERROR" | grep -v '^--' | sed "s|^|$f: |") & while [ $(jobs -r | wc -l) -ge 4 ]; do sleep .1; done; done; wait
