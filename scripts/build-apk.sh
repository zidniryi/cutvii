#!/usr/bin/env bash
# Builds an installable arm64 APK. Needs the Android SDK and NDK and JDK 17.
set -euo pipefail
cd "$(dirname "$0")/.."

export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
export NDK_HOME=${NDK_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* | sort -V | tail -1)}
export JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v 17)}
# whisper.cpp is built with CMake: a portable arm64 build, without OpenMP
export ANDROID_NDK_ROOT=$NDK_HOME GGML_NATIVE=OFF GGML_OPENMP=OFF
export CMAKE_TOOLCHAIN_FILE=$PWD/scripts/android-arm64.cmake

# whisper-rs-sys 0.15 decides what to link from the machine it is built ON: a Mac build for Android asks for
# the macOS-only ggml-blas library. An empty one satisfies it.
TOOLCHAIN=$(echo "$NDK_HOME"/toolchains/llvm/prebuilt/*)
STUBS=$PWD/.cache/android-stubs
mkdir -p "$STUBS"
[ -f "$STUBS/libggml-blas.a" ] || "$TOOLCHAIN/bin/llvm-ar" crs "$STUBS/libggml-blas.a"
export RUSTFLAGS="-L native=$STUBS"
export BINDGEN_EXTRA_CLANG_ARGS_aarch64_linux_android="--sysroot=$TOOLCHAIN/sysroot"

[ -f src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/libffmpeg.so ] || bash scripts/build-ffmpeg-android.sh
pnpm tauri android build --apk --target aarch64 "$@"

# Sign with this machine's Android debug key: fine for trying the app, not for a store.
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
KEY=$HOME/.android/debug.keystore
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
UNSIGNED=src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk
VERSION=$(node -p "require('./package.json').version")
mkdir -p release-apk
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --out "release-apk/CutVii-$VERSION-arm64.apk" "$UNSIGNED"
rm -f release-apk/*.idsig
ls -lh release-apk
