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
LIB=$(ls "$D"/bin/*.a); INC="-I$D/include -I$D/gen/include -I$D/gdextension"
F="-std=c++20 -O3 -ffast-math -fno-finite-math-only -fPIC -fvisibility=hidden -DNDEBUG -shared"
case $T in
  linux) g++ $F -march=x86-64-v3 $INC *.cpp "$LIB" -pthread -o ../bin/libglow.linux.x86_64.so;;
  android-*) A=${T#android-}; C=$(ls "$ANDROID_NDK_ROOT"/toolchains/llvm/prebuilt/*/bin/clang++ | head -1); [ $A = arm64 ] && X="--target=aarch64-linux-android29 -march=armv8.2-a" || X="--target=x86_64-linux-android29 -msse4.2"
    "$C" $F $X $INC *.cpp "$LIB" -static-libstdc++ -llog -Wl,-z,max-page-size=16384 -s -o ../bin/libglow.android.$A.so;;
esac
ls -la ../bin
