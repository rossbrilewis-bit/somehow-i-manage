#!/bin/bash
# Builds the light library.  native/build.sh linux | android-arm64 | android-x86_64
# Needs scons, and for Android ANDROID_NDK_ROOT. godot-cpp is fetched at a fixed commit, one copy per platform.
set -euo pipefail
cd "$(dirname "$0")"; HERE=$PWD; T=$1; W=${HP_BUILD:-/tmp/hp-build}; D=$W/godot-cpp-$T; REV=7d69bf2
mkdir -p "$W" ../bin
if [ ! -f "$D/.ok" ]; then
  rm -rf "$D"; git clone -q https://github.com/godotengine/godot-cpp.git "$D"; git -C "$D" checkout -q $REV
  case $T in linux) A="platform=linux arch=x86_64";; android-arm64) A="platform=android arch=arm64";; android-x86_64) A="platform=android arch=x86_64";; esac
  [[ $T == android* ]] && A="$A ndk_version=$(basename "$ANDROID_NDK_ROOT")"
  (cd "$D" && scons $A target=template_release api_version=4.7 build_profile="$HERE/profile.json" -j"$(nproc)" > build.log 2>&1) || { tail -20 "$D/build.log"; exit 1; }
  touch "$D/.ok"
fi
LIB=$(ls "$D"/bin/*.a); INC="-I$D/include -I$D/gen/include -I$D/gdextension"; O=$W/astcenc-$T; mkdir -p "$O"
F="-std=c++20 -O3 -fPIC -fvisibility=hidden -DNDEBUG"; Q="-DASTCENC_SVE=0 -DASTCENC_BLOCK_MAX_TEXELS=16"; N="-DASTCENC_NEON=0 -DASTCENC_SSE=41 -DASTCENC_POPCNT=1"
case $T in
  linux) CC=g++; X="-march=x86-64-v3"; Q="$Q $N -DASTCENC_AVX=2 -DASTCENC_F16C=1"; L="-pthread"; OUT=linux.x86_64;;
  android-*) A=${T#android-}; CC=$(ls "$ANDROID_NDK_ROOT"/toolchains/llvm/prebuilt/*/bin/clang++ | head -1); L="-static-libstdc++ -llog -Wl,-z,max-page-size=16384 -s"; OUT=android.$A
    if [ $A = arm64 ]; then X="--target=aarch64-linux-android29 -march=armv8.2-a -femulated-tls"; Q="$Q -DASTCENC_NEON=1 -DASTCENC_SSE=0 -DASTCENC_AVX=0 -DASTCENC_POPCNT=0 -DASTCENC_F16C=0"; else X="--target=x86_64-linux-android29 -msse4.2 -mpopcnt -femulated-tls"; Q="$Q $N -DASTCENC_AVX=0 -DASTCENC_F16C=0"; fi;;
esac
# the picture packer needs exact arithmetic, the light does not
for c in astcenc/*.cpp; do o=$O/$(basename "$c" .cpp).o; [ "$o" -nt "$c" ] || echo "$c $o"; done | xargs -r -P "$(nproc)" -n 2 sh -c "\"$CC\" $F $X $Q -ffp-contract=off -c \$0 -o \$1"
for c in *.cpp; do echo "$c $O/$(basename "$c" .cpp).o"; done | xargs -r -P "$(nproc)" -n 2 sh -c "\"$CC\" $F -ffast-math -fno-finite-math-only $X $INC -c \$0 -o \$1"
# godot-cpp is built for Android 7, where each thread's own memory works another way than on 10. Mixed, Godot closes the game when it makes the first Glow.
if [[ $T == android* ]]; then NM=$(dirname "$CC")/llvm-nm; V=_get_construct_infoEvE4info
  [ "$("$NM" "$O/register.o" 2>/dev/null | awk "/$V/{print \$NF}" | sort -u)" = "$("$NM" "$LIB" 2>/dev/null | awk "/$V/{print \$NF}" | sort -u)" ] || { echo "error: the two libraries keep their threads' memory differently"; exit 1; }
fi
"$CC" -shared $X "$O"/*.o "$LIB" $L -o ../bin/libglow.$OUT.so
ls -la ../bin
