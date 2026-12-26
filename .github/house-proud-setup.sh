#!/bin/bash
# Fetches what House Proud is built with. house-proud-setup.sh linux | android
set -euo pipefail
V=${GODOT:-4.7.2}; U=https://github.com/godotengine/godot/releases/download/$V-stable; T=${RUNNER_TEMP:-/tmp}
get() { for i in 1 2 3; do curl -fsSL --retry 3 -o "$2" "$1" && return; sleep 10; done; return 1; }
get "$U/Godot_v$V-stable_linux.x86_64.zip" "$T/godot.zip"; unzip -qo "$T/godot.zip" -d "$T/godot"; sudo install "$T/godot/Godot_v$V-stable_linux.x86_64" /usr/local/bin/godot; godot --version
pip install -q scons 2>/dev/null || pip install -q --break-system-packages scons
if [ "$1" = linux ]; then sudo apt-get update -q > /dev/null; sudo apt-get install -y -q mesa-vulkan-drivers xvfb libvulkan1 > /dev/null; exit 0; fi
D=~/.local/share/godot/export_templates/$V.stable
if [ ! -f "$D/android_release.apk" ]; then get "$U/Godot_v$V-stable_export_templates.tpz" "$T/t.tpz"; mkdir -p "$D"; unzip -qoj "$T/t.tpz" templates/android_debug.apk templates/android_release.apk templates/version.txt -d "$D"; rm "$T/t.tpz"; fi
mkdir -p ~/.config/godot; printf '[gd_resource type="EditorSettings" format=3]\n\n[resource]\nexport/android/android_sdk_path = "%s"\nexport/android/java_sdk_path = "%s"\n' "$ANDROID_HOME" "$JAVA_HOME" > ~/.config/godot/editor_settings-4.7.tres
N=${ANDROID_NDK_LATEST_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* | sort -V | tail -1)}; echo "ANDROID_NDK_ROOT=$N" >> "$GITHUB_ENV"; echo "NDK $N"
