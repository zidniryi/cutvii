# The NDK toolchain defaults to 32-bit ARM. whisper.cpp is configured by a build script that only forwards
# CMAKE_* variables, so the target is fixed here.
set(ANDROID_ABI arm64-v8a)
set(ANDROID_PLATFORM android-26)
include("$ENV{NDK_HOME}/build/cmake/android.toolchain.cmake")
