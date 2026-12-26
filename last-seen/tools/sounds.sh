#!/bin/bash
# makes public/a/m from the recordings named in LICENSES.md:  tools/sounds.sh <folder with one folder for each opengameart page>
F=$1; O="$(cd "$(dirname "$0")/.." && pwd)/public/a/m"; mkdir -p "$O"
s(){ ffmpeg -v error -y -i "$F/$1" -ac 1 -ar 44100 -af "$3" -c:a libvorbis -q:a ${4:-4} "$O/$2.ogg" & }
m(){ ffmpeg -v error -y -ss ${3:-0} -t ${4:-200} -i "$F/$1" -ac 2 -ar 44100 -af "loudnorm=I=-15:TP=-1.5,afade=t=in:d=0.4,afade=t=out:st=$(( ${4:-200} - 4 )):d=4" -c:a libvorbis -q:a 2.5 "$O/$2.ogg" & }
R=racing-car-engine-sound-loops; s $R/loop_0.wav eng0 "volume=0.7" 6; s $R/loop_3_0.wav eng1 "volume=0.7" 6; s $R/loop_5_0.wav eng2 "volume=0.7" 6
s car-tire-squeal-skid-loop/tires_squal_loop.wav skid "highpass=f=250,lowpass=f=7500,volume=0.8" 4; s helicopter-sfx/heli_0.ogg heli "atrim=2:14,asetpts=PTS-STARTPTS,volume=0.9"; s amb-rain-loop-1/amb_rain_loop_1.ogg rain "atrim=5:35,asetpts=PTS-STARTPTS,volume=1.2" 3; s "high-traffic-road-sounds/gatve%20Varniu_2.ogg" town "atrim=2:50,asetpts=PTS-STARTPTS,lowpass=f=5000" 3
s crash-collision/qubodup-crash.ogg crash "volume=1.5"; s glass-break/glass_breaking.wav glass "volume=1"; s explosion-0/explosion.wav boom "volume=1.2"; s metal-impact-sounds/thud2.wav thud "volume=1.5"; s metal-impact-sounds/bong1.wav bong "volume=1"; s metal-impact-sounds/clink2.wav clink "volume=1"; s cardoorsfx/door_opening.wav dooro "volume=1.3"; s cardoorsfx/door_closing.wav doorc "volume=1.3"; s car-engine-start-01/engine_start_02.mp3 start "volume=1.2"
s frequency-static-sound-effects/static10demo.mp3 static "atrim=1:4,asetpts=PTS-STARTPTS,volume=0.8"; for i in 0 2 3 5; do s footsteps-on-different-surfaces/footsteps_0_x/$i.ogg step$i "volume=1.2"; done
m calm-relax-1-synthwave-421k/lifewave.mp3 low 0 150; m 80s-mysterywave-music/80s_mysterywave.mp3 mystery 0 180; m chase-in-the-night/chase_in_the_night_0.ogg night 0 118; m cyber-runner-music/cyber_runner.ogg runner 0 98; m aerobics-synth-wave/Synth_Wave_2.mp3 aerobics 0 134; m all-the-fight-left/01_holiznacc0_-_all_the_fight_left.ogg fight 0 170; m calm-ambient-1-synthwave-4k/001_Synthwave_4k.mp3 calm 0 156
wait; du -sh "$O"; ls "$O" | wc -l
