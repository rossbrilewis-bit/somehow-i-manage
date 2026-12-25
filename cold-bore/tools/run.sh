#!/bin/bash
# tools/run.sh <map> [-q]   bakes one map, hiding Blender's chatter
cd "$(dirname "$0")/.."; ${CB_PY:-/tmp/claude-0/s/315556621083/scratchpad/bv/bin/python} tools/maps/$1.py $2 2>&1 | grep --line-buffered -vE 'Fra:|^Baking|INFO|Warn|glTF|Deprec|use_nodes|ERROR (Draco|Mesh)|^\s*$|Read blend|^[0-9:.]+ +(render|bake|gltf|blender)|\| bake'
