#!/bin/sh
# Squeezes the cut-down models for shipping: tools/pack.sh <folder of glb> ; needs @gltf-transform/cli
for f in "$1"/*.glb; do n=$(basename $f .glb); npx --yes @gltf-transform/cli optimize $f public/a/m/$n.glb --compress meshopt --texture-compress webp --texture-size ${2:-1024} --simplify false --palette false --instance false > /dev/null 2>&1 || echo "failed $n"; done; ls -la public/a/m | awk '{print $5,$9}'
