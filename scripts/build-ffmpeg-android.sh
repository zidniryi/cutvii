#!/usr/bin/env bash
# Builds LGPL FFmpeg and FFprobe for Android (arm64) and puts them where the APK picks them up.
# They are programs named like libraries: an APK only installs lib*.so, and only that folder may be run from.
# Needs ANDROID_HOME and NDK_HOME.
set -euo pipefail

VERSION=9.0.3
SHA256=ca9648b3add91f598ae8fecdddc18d8e58adc210efff22fd14a3ed39664aa7da
API=26
ROOT=$(cd "$(dirname "$0")/.." && pwd)
WORK=$ROOT/.cache/ffmpeg-android
OUT=$ROOT/src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a
: "${NDK_HOME:?set NDK_HOME to the Android NDK folder}"
BIN=$(echo "$NDK_HOME"/toolchains/llvm/prebuilt/*/bin)

mkdir -p "$WORK/build" "$OUT"
cd "$WORK"
archive=ffmpeg-$VERSION.tar.xz
[ -f "$archive" ] || curl -sSfLO "https://ffmpeg.org/releases/$archive"
echo "$SHA256  $archive" | shasum -a 256 -c -
[ -d "ffmpeg-$VERSION" ] || tar xf "$archive"

cd build
"../ffmpeg-$VERSION/configure" \
  --target-os=android --arch=aarch64 --cpu=armv8-a --enable-cross-compile \
  --cc="$BIN/aarch64-linux-android$API-clang" --cxx="$BIN/aarch64-linux-android$API-clang++" \
  --nm="$BIN/llvm-nm" --ar="$BIN/llvm-ar" --ranlib="$BIN/llvm-ranlib" --strip="$BIN/llvm-strip" \
  --enable-jni --enable-mediacodec --enable-zlib --disable-doc --disable-ffplay --enable-pic \
  --extra-ldflags="-Wl,-z,max-page-size=16384" > configure.log
make -j"$(getconf _NPROCESSORS_ONLN)" > make.log 2>&1
"$BIN/llvm-strip" -o "$OUT/libffmpeg.so" ffmpeg
"$BIN/llvm-strip" -o "$OUT/libffprobe.so" ffprobe
ls -l "$OUT"
