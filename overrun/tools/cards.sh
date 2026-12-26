#!/bin/sh
# The pictures of the vehicles in the menus. Needs the dev server on 5210:  sh tools/cards.sh WORK_DIR
cd "$(dirname "$0")/.."; export W=560 H=420 FINE=2; mkdir -p "$1"
for g in pip,wasp,needle,carrier,drover,moor,bertil zip,pepper,linnet,brannock,falke,skov,varg cumbre,goblin,sorano,vela,lancet,decima,aurel; do node dev/cars.cjs "$1" $g card noon & done; wait
for f in "$1"/*_card.png; do ffmpeg -loglevel error -y -i "$f" -vf scale=480:360:flags=lanczos -c:v libwebp -quality 82 "public/a/v_$(basename "$f" _card.png).webp"; done
