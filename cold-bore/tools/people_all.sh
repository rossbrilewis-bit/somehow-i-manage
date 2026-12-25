#!/bin/bash
# converts every checked-out Rocketbox avatar and the animation clips (3 at a time)
cd "$(dirname "$0")/.."; PY=${CB_PY:-/tmp/claude-0/s/315556621083/scratchpad/bv/bin/python}; A=/home/user/microsoft/microsoft-rocketbox/Assets/Avatars
F='KB|Error|no colour|Trace|^[a-z_0-9]+ [0-9]+ '
{ ls -d $A/Professions/Military* $A/Adults/Male_Adult_0* $A/Adults/Female_Adult_0*; ls -d $A/Adults/*_1* $A/Adults/*_2* $A/Professions/* ; } | sed "s#$A/##" | awk '!s[$0]++' | xargs -P 3 -n 5 $PY tools/people.py 2>&1 | grep -E "$F"
