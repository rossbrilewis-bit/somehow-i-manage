#!/bin/bash
# runs a script that needs no screen: dev/run.sh dev/x.ts [args]
f=$1; shift; o=${TMPDIR:-/tmp}/ls-$(basename $f .ts).mjs; npx esbuild $f --bundle --platform=node --format=esm --outfile=$o --log-level=error --banner:js="import{createRequire}from'module';const require=createRequire(import.meta.url);" && node $o "$@"
